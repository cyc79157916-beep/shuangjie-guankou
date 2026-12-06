/**
 * 统一错误处理与业务错误类型
 */
import type { NextFunction, Request, Response } from 'express';
import type { ApiError } from '../models/types.js';

/** 业务错误：带 HTTP 状态码与错误码，由路由抛出、统一错误中间件捕获 */
export class HttpError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/** 400 参数错误快捷构造 */
export function badRequest(message: string): HttpError {
  return new HttpError(400, 'BAD_REQUEST', message);
}

/** 404 资源不存在快捷构造 */
export function notFound(message: string): HttpError {
  return new HttpError(404, 'NOT_FOUND', message);
}

/** 校验路径参数为合法正整数 id，非法时抛 400 */
export function parseId(raw: string, name = 'id'): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw badRequest(`${name} 必须是正整数`);
  }
  return id;
}

/** 404 兜底：未匹配的路由 */
export function notFoundHandler(_req: Request, res: Response): void {
  const body: ApiError = {
    success: false,
    error: { code: 'NOT_FOUND', message: '接口不存在' },
  };
  res.status(404).json(body);
}

/** async 路由包装器：Express 4 不自动捕获异步 handler 异常，须显式转交 next(err) */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
}

/** 全局错误处理中间件 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof HttpError) {
    const body: ApiError = {
      success: false,
      error: { code: err.code, message: err.message },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  // express.json() 解析失败抛带 status/type 的 SyntaxError：属客户端错误，按 400 返回（不刷错误日志）
  const parseErr = err as { status?: unknown; type?: unknown };
  if (
    err instanceof SyntaxError &&
    parseErr.status === 400 &&
    parseErr.type === 'entity.parse.failed'
  ) {
    const body: ApiError = {
      success: false,
      error: { code: 'BAD_REQUEST', message: '请求体不是合法的 JSON' },
    };
    res.status(400).json(body);
    return;
  }

  console.error('[API] 未捕获错误:', err);
  const body: ApiError = {
    success: false,
    error: { code: 'INTERNAL_ERROR', message: '服务器内部错误' },
  };
  res.status(500).json(body);
}
