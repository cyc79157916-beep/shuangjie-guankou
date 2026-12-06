#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
生成《双节·关口》v3.3 审核Word文档
基于 generate-word-doc-v3.py 改造：
- 完整导出 variants / nested / branch / presentIf / skipIf / stageMonologue
- 锁定规则表从 content/rules.json 动态读取
- 新增结局判定矩阵（content/v3/rules/ending-matrix.json）
- 新增法规引用附录（content/v1.2/regulations.json）
- 封面日期、数量统计均从数据实时生成
必须从仓库根目录运行（脚本使用相对路径）。
"""

import json
import datetime
from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

# ============================================================================
# 基础工具
# ============================================================================

def set_chinese_font(run, font_name='宋体', font_size=10.5):
    """设置中文字体"""
    run.font.name = font_name
    run.font.size = Pt(font_size)
    run._element.rPr.rFonts.set(qn('w:eastAsia'), font_name)


def add_heading(doc, text, level=1):
    """添加标题"""
    heading = doc.add_heading('', level=level)
    run = heading.add_run(text)
    set_chinese_font(run, '黑体', 16 if level == 1 else 14 if level == 2 else 12)
    run.font.color.rgb = RGBColor(0, 0, 0)
    return heading


def add_paragraph(doc, text, bold=False, italic=False, size=10.5):
    """添加段落"""
    p = doc.add_paragraph()
    run = p.add_run(text)
    set_chinese_font(run, '宋体', size)
    run.bold = bold
    run.italic = italic
    return p


def add_table(doc, headers, rows):
    """添加表格"""
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = 'Light Grid Accent 1'

    header_cells = table.rows[0].cells
    for i, header in enumerate(headers):
        cell = header_cells[i]
        cell.text = header
        for paragraph in cell.paragraphs:
            for run in paragraph.runs:
                set_chinese_font(run, '黑体', 10)
                run.bold = True

    for row_data in rows:
        row_cells = table.add_row().cells
        for i, cell_data in enumerate(row_data):
            cell = row_cells[i]
            cell.text = str(cell_data)
            for paragraph in cell.paragraphs:
                for run in paragraph.runs:
                    set_chinese_font(run, '宋体', 9)

    return table


def load_json(filepath):
    """加载JSON文件"""
    with open(filepath, 'r', encoding='utf-8') as f:
        return json.load(f)


# ============================================================================
# 可读化翻译表
# ============================================================================

# 谓词 id → 人话说明（对照 src/core/predicates.ts 注释）
PREDICATE_TEXT = {
    'receivedCountIsZero': '收受次数为 0（此前无任何收受行为）',
    'qianfangTriggered': '钱芳线已触发（CP3-3 选择了 B 或 C）',
    'integrityGe50AndNoFlags': '廉洁值≥50 且所有关键标志位均未置位（含收受严重标志）',
    'integrityBelow50OrHasFlags': '廉洁值<50 或已置关键标志位（上一条件的反面）',
    'playthroughGte2': '二周目及以上',
    'playthroughGte3': '三周目及以上',
    'cp2_2a_choseA': 'CP2-2A 选择了 A（拒绝）',
    'cp4_1a_choseA': 'CP4-1A 选择了 A（觉得不妥）',
    'cp4_2a_choseA': 'CP4-2A 选择了 A（拒绝透露）',
    'cp4_1b_stayed': 'CP4-1B 选择留下（未拒宴回家）',
    'receivedCountGte1': '收受次数≥1',
    'zhangweiPromiseMade': '张伟承诺已建立（CP2-3 或 CP2-2B 选了 C）',
    'orgAttentionGte2': '组织关注度≥2',
    'orgAttentionGte3': '组织关注度≥3',
    'wifeSuspicionGte2': '妻子怀疑度≥2',
    'qianfangEntangleGte1': '钱芳纠缠度≥1',
    'zhangweiTrustGte3': '张伟信任值≥3',
}

# 关系键 → 中文名
RELATION_TEXT = {
    'zhangweiTrust': '张伟信任值',
    'wifeSuspicion': '妻子怀疑度',
    'orgAttention': '组织关注度',
    'qianfangEntangle': '钱芳纠缠度',
}

# 规则 kind → 中文
RULE_KIND_TEXT = {
    'lock': '锁定',
    'unlock': '解锁',
    'variant': '变体',
}

OPT_TYPE_TEXT = {'green': '🟢 克制', 'yellow': '🟡 轻妥协', 'orange': '🟠 深陷'}


def predicate_text(pid):
    """谓词 id → 可读说明，未收录则保留原名"""
    if pid in PREDICATE_TEXT:
        return f'{PREDICATE_TEXT[pid]}（{pid}）'
    return pid


def rule_desc(rule_id, rules_by_id):
    """规则 id → 可读说明"""
    r = rules_by_id.get(rule_id)
    if r:
        return f'规则{rule_id}（{r.get("description", "")}）'
    return f'规则{rule_id}'


# ============================================================================
# 内容渲染
# ============================================================================

def render_option(doc, opt, indent='   '):
    """渲染单个选项（基础/变体/嵌套通用）"""
    opt_type = OPT_TYPE_TEXT.get(opt.get('type', ''), opt.get('type', ''))
    add_paragraph(doc, f'{indent}{opt["id"]}. {opt_type}', bold=True)
    add_paragraph(doc, f'{indent}   {opt.get("text", "")}')

    if 'innerThought' in opt:
        add_paragraph(doc, f'{indent}   【内心独白】{opt["innerThought"]}', italic=True, size=9)

    effect = opt.get('effect', {})
    effect_strs = []
    if 'integrity' in effect:
        effect_strs.append(f'廉洁值 {effect["integrity"]:+d}')
    if effect.get('received'):
        effect_strs.append('计入收受次数')
    if effect.get('setFlags'):
        effect_strs.append(f'置位标志: {", ".join(effect["setFlags"])}')
    if effect.get('relations'):
        rel_strs = [f'{RELATION_TEXT.get(k, k)} {v:+d}' for k, v in effect['relations'].items()]
        effect_strs.append(f'关系值: {", ".join(rel_strs)}')
    if effect_strs:
        add_paragraph(doc, f'{indent}   效果: {"; ".join(effect_strs)}', italic=True, size=9)

    if 'lockedBy' in opt:
        add_paragraph(doc, f'{indent}   锁定: 规则 {", ".join(opt["lockedBy"])}', italic=True, size=9)

    if 'consequence' in opt and isinstance(opt['consequence'], str):
        add_paragraph(doc, f'{indent}   【后果】{opt["consequence"]}', italic=True, size=9)


def render_choice_point(doc, cp, rules_by_id, regs_by_id):
    """渲染一个选择点（含条件、分支、变体、嵌套）"""
    add_heading(doc, f'{cp["id"]} {cp["title"]}', 3)

    # 出现 / 跳过条件
    if 'presentIf' in cp:
        add_paragraph(doc, f'【出现条件】仅当 {predicate_text(cp["presentIf"])} 时本选择点出现', italic=True, size=9)
    if 'skipIf' in cp:
        add_paragraph(doc, f'【跳过条件】当 {predicate_text(cp["skipIf"])} 时本选择点整点跳过（廉洁值+3）', italic=True, size=9)

    # 场景描述
    add_paragraph(doc, '【场景描述】', bold=True)
    add_paragraph(doc, cp.get('narration', ''))

    if 'detail' in cp:
        add_paragraph(doc, f'【你注意到】{cp["detail"]}', italic=True, size=9)

    # 阶段独白（按廉洁值分档）
    if 'stageMonologue' in cp:
        add_paragraph(doc, '【阶段独白】（按廉洁值分档播放）', bold=True)
        for key, mono in cp['stageMonologue'].items():
            label = {'clean': '清明', 'flawed': '有瑕', 'risk': '高危'}.get(key, key)
            add_paragraph(doc, f'   〔{label}档·廉洁值≥{mono.get("min", 0)}〕{mono.get("text", "")}', italic=True, size=9)

    # 分支条件
    branch = cp.get('branch')
    if branch:
        add_paragraph(doc,
            f'【分支】当 {predicate_text(branch["when"])} 时使用「{branch["use"]}」变体，'
            f'否则使用「{branch["else"]}」变体',
            italic=True, size=9)

    # 变体触发条件（规则驱动）
    for vw in cp.get('variantWhen', []):
        add_paragraph(doc,
            f'【变体触发】当 {rule_desc(vw["rule"], rules_by_id)} 成立时使用「{vw["use"]}」变体',
            italic=True, size=9)

    # 基础选项
    if cp.get('options'):
        add_paragraph(doc, '【选项】', bold=True)
        for opt in cp['options']:
            render_option(doc, opt)

    # 变体选项
    for variant_key, variant in (cp.get('variants') or {}).items():
        add_paragraph(doc, f'【变体：{variant_key}】', bold=True)
        if variant.get('note'):
            add_paragraph(doc, f'   说明: {variant["note"]}', italic=True, size=9)
        for opt in variant.get('options', []):
            render_option(doc, opt)

    # 嵌套子选项
    if cp.get('nested'):
        nw = cp.get('nestedWhen', {})
        cond_parts = []
        if 'rule' in nw:
            cond_parts.append(rule_desc(nw['rule'], rules_by_id) + ' 成立')
        if 'after' in nw:
            cond_parts.append(f'本点先选择了 {"/".join(nw["after"])}')
        cond = ' 且 '.join(cond_parts) if cond_parts else '满足嵌套条件'
        add_paragraph(doc, f'【嵌套子选项】触发条件：{cond}', bold=True)
        for opt in cp['nested']:
            render_option(doc, opt)

    # 法规引用
    if cp.get('regulationRefs'):
        ref_strs = []
        for rid in cp['regulationRefs']:
            reg = regs_by_id.get(rid)
            if reg:
                ref_strs.append(f'{rid}（{reg.get("name", "")}{reg.get("article", "")}·{reg.get("clauseTitle", "")}）')
            else:
                ref_strs.append(rid)
        add_paragraph(doc, f'【法规引用】{"; ".join(ref_strs)}', italic=True, size=9)

    # 后果
    if 'consequence' in cp and isinstance(cp['consequence'], dict):
        add_paragraph(doc, f'【后果】{cp["consequence"].get("hint", "")}', italic=True, size=9)
        add_paragraph(doc, f'【锁定影响】{cp["consequence"].get("lockingImpact", "")}', italic=True, size=9)


# ============================================================================
# 主流程
# ============================================================================

def main():
    # ---- 加载数据 ----
    chapters = []
    for ch_num in range(1, 6):
        chapters.append(load_json(f'content/v3/chapters/chapter{ch_num}.json'))

    rules_data = load_json('content/rules.json')
    rules = rules_data['rules']
    rules_by_id = {r['id']: r for r in rules}

    darklines = load_json('content/v3/darklines/darklines.json')['darklines']
    inner_voices = load_json('content/v3/innerVoice/innerVoice.json')['innerVoices']
    ending_matrix = load_json('content/v3/rules/ending-matrix.json')
    regulations = load_json('content/v1.2/regulations.json')['regulations']
    regs_by_id = {r['id']: r for r in regulations}

    # ---- 统计 ----
    cp_count = sum(len(ch.get('choicePoints', [])) for ch in chapters)
    # 法规引用位置（章节 CP + 结局矩阵）
    ref_usage = {}
    for ch in chapters:
        for cp in ch.get('choicePoints', []):
            for rid in cp.get('regulationRefs', []):
                ref_usage.setdefault(rid, []).append(cp['id'])
    for eid, e in ending_matrix['endingMatrix'].items():
        for rid in e.get('regulationRefs', []):
            ref_usage.setdefault(rid, []).append(f'结局{eid}')

    today = datetime.date.today()
    date_str = f'{today.year}年{today.month}月{today.day}日'

    doc = Document()

    # 设置默认字体
    style = doc.styles['Normal']
    style.font.name = '宋体'
    style._element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')

    # ========== 封面 ==========
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run('《双节·关口》v3.3 审核文档')
    set_chinese_font(run, '黑体', 22)
    run.bold = True

    doc.add_paragraph()

    info = doc.add_paragraph()
    info.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = info.add_run(
        f'警示教育互动游戏\n剧本重构版\n\n{date_str}\n\n'
        f'选择点 {cp_count} 个 · 暗线 {len(darklines)} 条 · NPC内心戏 {len(inner_voices)} 条\n'
        f'法规引用 {len(ref_usage)} 项'
    )
    set_chinese_font(run, '宋体', 14)

    doc.add_page_break()

    # ========== 目录 ==========
    add_heading(doc, '目录', 1)
    toc_items = [
        '一、重构说明',
        '二、锁定机制设计',
        f'三、全部章节内容（{cp_count}个选择点）',
        f'四、暗线片段（{len(darklines)}个）',
        f'五、NPC内心戏（{len(inner_voices)}条）',
        '六、结局判定矩阵',
        '七、法规引用附录',
        '八、审核清单',
    ]
    for item in toc_items:
        add_paragraph(doc, item, size=12)

    doc.add_page_break()

    # ========== 一、重构说明 ==========
    add_heading(doc, '一、重构说明', 1)

    add_heading(doc, '1.1 重构原因', 2)
    add_paragraph(doc, '原剧本存在以下问题：')
    add_paragraph(doc, '1. 一上来就送礼，玩家立即警惕，缺乏"温水煮青蛙"的感觉')
    add_paragraph(doc, '2. 选项对错分明，玩家知道该选什么，缺乏模棱两可')
    add_paragraph(doc, '3. 场景重复堆叠，缺乏层层递进')
    add_paragraph(doc, '4. 没有后悔感，选了B/C立即看到后果')

    add_heading(doc, '1.2 重构核心思路', 2)
    add_paragraph(doc, '1. 第一章不再是"收礼"，而是"帮忙"——从工作日常的模糊地带开始')
    add_paragraph(doc, '2. 每个选项都模棱两可，都能说服自己')
    add_paragraph(doc, '3. 锁定机制：前面给了面子，后面就说不出口拒绝')
    add_paragraph(doc, '4. 后悔感后置：到第四章才发现"原来当初的帮忙是围猎的开始"')

    add_heading(doc, '1.3 重构亮点', 2)
    add_paragraph(doc, '1. 无任何"送礼"场景，全部是工作日常的模糊地带')
    add_paragraph(doc, '2. 每个选项都有内心独白，展示"为什么有人会这样选"')
    add_paragraph(doc, '3. 锁定机制：承诺升级，前面怎么选，后面就只能顺着走')
    add_paragraph(doc, '4. 伏笔后置：第一章的选择，到第四章才爆发')

    doc.add_page_break()

    # ========== 二、锁定机制设计 ==========
    add_heading(doc, '二、锁定机制设计', 1)

    add_heading(doc, '2.1 承诺升级机制', 2)
    add_paragraph(doc, '核心逻辑：前面怎么选，后面就只能顺着走')
    add_paragraph(doc, '')
    add_paragraph(doc, '示例：')
    add_paragraph(doc, '第一章：帮张伟看文件（给面子）')
    add_paragraph(doc, '  ↓')
    add_paragraph(doc, '第二章：张伟请你吃饭')
    add_paragraph(doc, '  ↓  "直接拒绝"被锁定')
    add_paragraph(doc, '  ↓  你只能选：模糊答应 / 找借口推托（但张伟会再约）')
    add_paragraph(doc, '  ↓')
    add_paragraph(doc, '第四章：张伟提出"透个底"')
    add_paragraph(doc, '  ↓  "严词拒绝"被锁定')
    add_paragraph(doc, '  ↓  你只能选：模糊应对 / 部分透露')

    add_heading(doc, '2.2 锁定规则矩阵', 2)
    add_paragraph(doc, f'（以下规则动态读取自 content/rules.json，版本 {rules_data.get("version", "")}）', italic=True, size=9)
    if rules_data.get('note'):
        add_paragraph(doc, f'规则表说明：{rules_data["note"]}', italic=True, size=9)

    def format_rule_effect(effect):
        parts = []
        if effect.get('locks'):
            parts.append('锁定: ' + ', '.join(f'{cp}的{opt}选项' for cp, opt in effect['locks']))
        if effect.get('nested'):
            parts.append(f'解锁嵌套子选项: {effect["nested"]}')
        if effect.get('variantOf'):
            parts.append('切换变体: ' + ', '.join(effect['variantOf']))
        if effect.get('weakenTraps'):
            parts.append('弱化围猎陷阱')
        return '; '.join(parts) if parts else '—（文本改写型，见说明）'

    add_table(doc,
        ['规则', '类型', '触发条件', '说明', '效果'],
        [[r['id'],
          RULE_KIND_TEXT.get(r.get('kind', ''), r.get('kind', '')),
          r.get('when', ''),
          r.get('description', ''),
          format_rule_effect(r.get('effect', {}))]
         for r in rules]
    )

    add_heading(doc, '2.3 锁定的表现', 2)
    add_paragraph(doc, '不是灰色置灰，而是"说不出口"：')
    add_paragraph(doc, '')
    add_paragraph(doc, '旧表现（灰色锁定）：')
    add_paragraph(doc, '[A] 严词拒绝（🔒此刻已无法回头）')
    add_paragraph(doc, '→ 玩家知道"这是正确选项但被锁了"')
    add_paragraph(doc, '')
    add_paragraph(doc, '新表现（说不出口）：')
    add_paragraph(doc, '[A] 严词拒绝（可选，但选了之后……）')
    add_paragraph(doc, '   张伟愣住："明远，你这是什么意思？"')
    add_paragraph(doc, '   【你想：话到嘴边，却说不出口。之前都答应了，')
    add_paragraph(doc, '    现在翻脸，以后同学还怎么做？】')
    add_paragraph(doc, '→ 玩家体验到"说不出口"的窒息感')

    doc.add_page_break()

    # ========== 三、全部章节内容 ==========
    add_heading(doc, f'三、全部章节内容（{cp_count}个选择点）', 1)

    for ch_num, chapter in enumerate(chapters, start=1):
        add_heading(doc, f'第{ch_num}章·{chapter["title"]}', 2)
        add_paragraph(doc, f'【章节说明】{chapter.get("summary", "")}', italic=True)
        doc.add_paragraph()

        for cp in chapter.get('choicePoints', []):
            render_choice_point(doc, cp, rules_by_id, regs_by_id)
            doc.add_paragraph()

        doc.add_page_break()

    # ========== 四、暗线片段 ==========
    add_heading(doc, f'四、暗线片段（{len(darklines)}个）', 1)

    for dl in darklines:
        add_heading(doc, f'{dl["id"]} {dl["title"]}', 2)
        add_paragraph(doc, f'视角: {dl.get("perspective", "")}', bold=True)
        add_paragraph(doc, f'场景: {dl.get("scene", "")}')
        add_paragraph(doc, f'触发条件: {dl.get("conditionText", "")}')
        add_paragraph(doc, f'解锁周目: 第{dl.get("unlockPlaythrough", 2)}周目')
        doc.add_paragraph()
        add_paragraph(doc, dl.get('content', ''))
        doc.add_paragraph()
        if dl.get('effect'):
            eff = dl['effect']
            add_paragraph(doc,
                f'效果: {RELATION_TEXT.get(eff["relationKey"], eff["relationKey"])} {eff["delta"]:+d}',
                italic=True, size=9)
        doc.add_paragraph()

    doc.add_page_break()

    # ========== 五、NPC内心戏 ==========
    add_heading(doc, f'五、NPC内心戏（{len(inner_voices)}条）', 1)

    npcs = {}
    for iv in inner_voices:
        npcs.setdefault(iv['npc'], []).append(iv)

    for npc_name, ivs in npcs.items():
        add_heading(doc, f'{npc_name}（{len(ivs)}条）', 2)
        for iv in ivs:
            cp_label = '结局' if iv['choicePoint'] == 'ENDING' else iv['choicePoint']
            add_paragraph(doc, f'{cp_label} {iv["sceneTitle"]}', bold=True)
            add_paragraph(doc, f'表面行为: {iv.get("surfaceBehavior", "")}', italic=True, size=9)
            add_paragraph(doc, f'解锁周目: 第{iv.get("unlockPlaythrough", 3)}周目', italic=True, size=9)
            add_paragraph(doc, iv.get('content', ''))
            doc.add_paragraph()

    doc.add_page_break()

    # ========== 六、结局判定矩阵 ==========
    add_heading(doc, '六、结局判定矩阵', 1)
    add_paragraph(doc, f'（读取自 content/v3/rules/ending-matrix.json，版本 {ending_matrix.get("version", "")}）', italic=True, size=9)
    if ending_matrix.get('note'):
        add_paragraph(doc, ending_matrix['note'], italic=True, size=9)

    add_heading(doc, '6.1 结局分档', 2)
    em_rows = []
    for eid in sorted(ending_matrix['endingMatrix'].keys()):
        e = ending_matrix['endingMatrix'][eid]
        rng = e.get('integrityRange')
        rng_str = f'{rng[0]}–{rng[1]}' if rng else '不限（标志一票否决）'
        em_rows.append([
            f'{eid} {e.get("name", "")}',
            rng_str,
            e.get('condition', ''),
            e.get('result', ''),
            ', '.join(e.get('regulationRefs', [])) or '—',
        ])
    add_table(doc, ['结局', '廉洁值区间', '判定条件', '处理结果', '法规依据'], em_rows)

    add_heading(doc, '6.2 标志位规则', 2)
    add_table(doc,
        ['标志位', '规则'],
        [[flag, desc] for flag, desc in ending_matrix.get('flagRules', {}).items()]
    )

    add_heading(doc, '6.3 数值设计', 2)
    vd = ending_matrix.get('valueDesign', {})
    add_paragraph(doc, f'初始廉洁值: {vd.get("initialIntegrity", "")}')
    rng = vd.get('integrityRange')
    if rng:
        add_paragraph(doc, f'廉洁值区间: {rng[0]}–{rng[1]}')
    if vd.get('fullGreenMax') is not None:
        add_paragraph(doc, f'全克制理论上限: {vd["fullGreenMax"]}')
    if vd.get('note'):
        add_paragraph(doc, f'说明: {vd["note"]}')

    doc.add_page_break()

    # ========== 七、法规引用附录 ==========
    add_heading(doc, '七、法规引用附录', 1)
    add_paragraph(doc, '本附录汇总剧本各选择点与结局判定中实际引用的法规条目。', size=10.5)
    add_paragraph(doc, '注：regulations.json 当前仅登记法规名称、条款、主题与适用说明，未收录条文全文；条文内容以正式法规文本为准，引用口径待纪检/法务核实。', italic=True, size=9)

    ref_rows = []
    for rid in sorted(ref_usage.keys()):
        reg = regs_by_id.get(rid, {})
        ref_rows.append([
            rid,
            reg.get('name', '（未收录）'),
            reg.get('article', ''),
            reg.get('clauseTitle', ''),
            reg.get('applicableOutcome', ''),
            ', '.join(ref_usage[rid]),
        ])
    add_table(doc, ['法规ID', '法规名称', '条款', '主题', '适用说明', '引用位置'], ref_rows)

    add_paragraph(doc, '')
    add_paragraph(doc, '各条目核实状态：', bold=True)
    for rid in sorted(ref_usage.keys()):
        reg = regs_by_id.get(rid)
        if reg and reg.get('verifyStatus'):
            add_paragraph(doc, f'{rid}: {reg["verifyStatus"]}', size=9)

    doc.add_page_break()

    # ========== 八、审核清单 ==========
    add_heading(doc, '八、审核清单', 1)

    add_heading(doc, '8.1 政治敏感性检查', 2)
    for item in ['无不当言论', '符合党纪国法', '无娱乐化违纪', '无低俗内容']:
        add_paragraph(doc, f'☐ {item}')

    add_heading(doc, '8.2 逻辑一致性检查', 2)
    for item in ['前后选择有因果链', '多轮对话自然流畅', '暗线与明线一致', 'NPC内心戏与表面行为对比鲜明',
                 '变体/分支/嵌套触发条件与规则表一致']:
        add_paragraph(doc, f'☐ {item}')

    add_heading(doc, '8.3 数值平衡检查', 2)
    for item in ['各路径都能达成E1-E6', '无死局（每个CP至少2个可选选项）',
                 '关系值变化合理（-2 ~ +2）', '廉洁值变化合理（-5 ~ +5）',
                 '结局矩阵分档与实际可达数值吻合']:
        add_paragraph(doc, f'☐ {item}')

    add_heading(doc, '8.4 文案质量检查', 2)
    for item in ['符合人物身份和场景', '选项模糊，不能一眼看出对错', '内心独白真实自然', '暗线片段有冲击力']:
        add_paragraph(doc, f'☐ {item}')

    add_heading(doc, '8.5 教育效果检查', 2)
    for item in ['一周目体验"温水煮青蛙"', '二周目看到暗线，恍然大悟',
                 '三周目理解NPC内心，洞察人性', '锁定机制增强代入感']:
        add_paragraph(doc, f'☐ {item}')

    doc.add_page_break()

    # ========== 审核记录 ==========
    add_heading(doc, '审核记录', 1)
    add_table(doc,
        ['审核人', '日期', '意见', '签字'],
        [['', '', '', '']] * 4
    )

    # 保存文档
    output_path = '《双节·关口》v3.3审核文档.docx'
    doc.save(output_path)
    print(f'Word document generated: {output_path}')
    print(f'统计: 选择点 {cp_count} 个, 暗线 {len(darklines)} 条, NPC内心戏 {len(inner_voices)} 条, 法规引用 {len(ref_usage)} 项')


if __name__ == '__main__':
    main()
