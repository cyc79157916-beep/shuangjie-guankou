#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
生成《双节·关口》v2.0 审核Word文档
包含：所有章节、暗线片段、NPC内心戏、审核清单、剧本框架
"""

import json
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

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
    
    # 表头
    header_cells = table.rows[0].cells
    for i, header in enumerate(headers):
        cell = header_cells[i]
        cell.text = header
        for paragraph in cell.paragraphs:
            for run in paragraph.runs:
                set_chinese_font(run, '黑体', 10)
                run.bold = True
    
    # 数据行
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

def main():
    doc = Document()
    
    # 设置默认字体
    style = doc.styles['Normal']
    style.font.name = '宋体'
    style._element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')
    
    # ========== 封面 ==========
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run('《双节·关口》v2.0 审核文档')
    set_chinese_font(run, '黑体', 22)
    run.bold = True
    
    doc.add_paragraph()
    
    info = doc.add_paragraph()
    info.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = info.add_run('警示教育互动游戏\n剧本审核版\n\n2026年9月8日')
    set_chinese_font(run, '宋体', 14)
    
    doc.add_page_break()
    
    # ========== 目录 ==========
    add_heading(doc, '目录', 1)
    toc_items = [
        '一、剧本框架',
        '二、全部章节内容（41个选择点）',
        '三、暗线片段（10个）',
        '四、NPC内心戏（15条）',
        '五、审核清单',
    ]
    for item in toc_items:
        add_paragraph(doc, item, size=12)
    
    doc.add_page_break()
    
    # ========== 一、剧本框架 ==========
    add_heading(doc, '一、剧本框架', 1)
    
    add_heading(doc, '1.1 章节结构总览', 2)
    add_table(doc,
        ['章节', '现有CP', '新增CP', '总数', '核心变化'],
        [
            ['第1章·节前·萌芽', '4', '+2', '6', '+妻子互动 + 暗线D1'],
            ['第2章·中秋·收礼与围猎', '6', '+3', '9', 'CP2-2拆成2轮 + 妻子互动 + 暗线D2/D3'],
            ['第3章·空档·暗涌', '4', '+2', '6', '钱芳线加深 + 暗线D4/D5'],
            ['第4章·国庆·深陷', '5', '+4', '9', 'CP4-1/4-2各拆2轮 + 妻子互动 + 暗线D6/D7'],
            ['第5章·节后·代价与终局', '6', '+4', '10', '妻子摊牌 + 组织谈话深化 + 暗线D8 + 周目差异'],
            ['合计', '25', '+15', '40', ''],
        ]
    )
    
    add_heading(doc, '1.2 周目系统', 2)
    add_paragraph(doc, '一周目：正常游玩，无提示，体验"温水煮青蛙"')
    add_paragraph(doc, '二周目：解锁暗线，看到组织视角，恍然大悟')
    add_paragraph(doc, '三周目：解锁NPC内心戏，理解人性，洞察围猎手段')
    add_paragraph(doc, '辅助模式：失败≥2次后可选开启，帮助而非降低难度')
    
    add_heading(doc, '1.3 关系值系统', 2)
    add_table(doc,
        ['关系值', '范围', '影响', '说明'],
        [
            ['张伟信任值', '0-10', '影响张伟行为与暗线触发', '围猎者关系'],
            ['妻子怀疑度', '0-10', '影响妻子行为与暗线触发', '家庭维度'],
            ['钱芳纠缠度', '0-10', '影响钱芳行为与暗线触发', '生活作风'],
            ['组织关注度', '0-10', '影响结局判定（暗线，玩家不可见）', '纪检视角'],
        ]
    )
    
    doc.add_page_break()
    
    # ========== 二、全部章节内容 ==========
    add_heading(doc, '二、全部章节内容（41个选择点）', 1)
    
    for ch_num in range(1, 6):
        chapter_file = f'content/v2/merged/chapter{ch_num}.json'
        try:
            chapter = load_json(chapter_file)
        except FileNotFoundError:
            continue
        
        add_heading(doc, f'第{ch_num}章·{chapter["title"]}', 2)
        add_paragraph(doc, f'【章节说明】{chapter.get("summary", "")}', italic=True)
        doc.add_paragraph()
        
        for cp in chapter.get('choicePoints', []):
            add_heading(doc, f'{cp["id"]} {cp["title"]}', 3)
            
            # 场景描述
            add_paragraph(doc, '【场景描述】', bold=True)
            add_paragraph(doc, cp.get('narration', ''))
            doc.add_paragraph()
            
            # 选项
            add_paragraph(doc, '【选项】', bold=True)
            for opt in cp.get('options', []):
                opt_type = {'green': '🟢 克制', 'yellow': '🟡 轻妥协', 'orange': '🟠 深陷'}.get(opt['type'], opt['type'])
                add_paragraph(doc, f'{opt["id"]}. {opt_type}', bold=True)
                add_paragraph(doc, f'   {opt["text"]}')
                
                # 效果
                effect = opt.get('effect', {})
                effect_strs = []
                if 'integrity' in effect:
                    effect_strs.append(f'廉洁值 {effect["integrity"]:+d}')
                if 'received' in effect and effect['received']:
                    effect_strs.append('计入收受次数')
                if 'setFlags' in effect:
                    effect_strs.append(f'置位标志: {", ".join(effect["setFlags"])}')
                if 'relations' in effect:
                    rel_strs = [f'{k}{v:+d}' for k, v in effect['relations'].items()]
                    effect_strs.append(f'关系值: {", ".join(rel_strs)}')
                if effect_strs:
                    add_paragraph(doc, f'   效果: {"; ".join(effect_strs)}', italic=True, size=9)
                doc.add_paragraph()
            
            # 条件
            if 'presentIf' in cp:
                add_paragraph(doc, f'【触发条件】{cp["presentIf"]}', italic=True, size=9)
            if 'skipIf' in cp:
                add_paragraph(doc, f'【跳过条件】{cp["skipIf"]}', italic=True, size=9)
            if 'branch' in cp:
                add_paragraph(doc, f'【分支条件】{cp["branch"]}', italic=True, size=9)
            
            doc.add_paragraph()
        
        # 暗线
        if chapter.get('darkLines'):
            add_heading(doc, f'第{ch_num}章暗线', 3)
            for dl in chapter['darkLines']:
                add_paragraph(doc, f'{dl.get("id", "")} {dl.get("title", "")}', bold=True)
                add_paragraph(doc, f'触发条件: {dl.get("conditionText", "")}', italic=True, size=9)
                add_paragraph(doc, dl.get('content', ''))
                doc.add_paragraph()
        
        doc.add_page_break()
    
    # ========== 三、暗线片段 ==========
    add_heading(doc, '三、暗线片段（10个）', 1)
    
    try:
        darklines = load_json('content/v2/darklines/darklines.json')
        for dl in darklines.get('darklines', []):
            add_heading(doc, f'{dl["id"]} {dl["title"]}', 2)
            add_paragraph(doc, f'视角: {dl.get("perspective", "")}', bold=True)
            add_paragraph(doc, f'场景: {dl.get("scene", "")}')
            add_paragraph(doc, f'触发条件: {dl.get("conditionText", "")}')
            add_paragraph(doc, f'解锁周目: 第{dl.get("unlockPlaythrough", 2)}周目')
            doc.add_paragraph()
            add_paragraph(doc, dl.get('content', ''))
            doc.add_paragraph()
            if dl.get('effect'):
                add_paragraph(doc, f'效果: {dl["effect"]["relationKey"]} {dl["effect"]["delta"]:+d}', italic=True, size=9)
            doc.add_paragraph()
    except FileNotFoundError:
        add_paragraph(doc, '暗线文件未找到')
    
    doc.add_page_break()
    
    # ========== 四、NPC内心戏 ==========
    add_heading(doc, '四、NPC内心戏（15条）', 1)
    
    try:
        innervoice = load_json('content/v2/innerVoice/innerVoice.json')
        
        # 按NPC分组
        npcs = {}
        for iv in innervoice.get('innerVoices', []):
            npc = iv['npc']
            if npc not in npcs:
                npcs[npc] = []
            npcs[npc].append(iv)
        
        for npc_name, ivs in npcs.items():
            add_heading(doc, f'{npc_name}（{len(ivs)}条）', 2)
            for iv in ivs:
                add_paragraph(doc, f'{iv["choicePoint"]} {iv["sceneTitle"]}', bold=True)
                add_paragraph(doc, f'表面行为: {iv.get("surfaceBehavior", "")}', italic=True, size=9)
                add_paragraph(doc, iv.get('content', ''))
                doc.add_paragraph()
    except FileNotFoundError:
        add_paragraph(doc, 'NPC内心戏文件未找到')
    
    doc.add_page_break()
    
    # ========== 五、审核清单 ==========
    add_heading(doc, '五、审核清单', 1)
    
    add_heading(doc, '5.1 政治敏感性检查', 2)
    checklist_political = [
        '无不当言论',
        '符合党纪国法',
        '无娱乐化违纪',
        '无低俗内容',
    ]
    for item in checklist_political:
        add_paragraph(doc, f'☐ {item}')
    
    add_heading(doc, '5.2 逻辑一致性检查', 2)
    checklist_logic = [
        '前后选择有因果链',
        '多轮对话自然流畅',
        '暗线与明线一致',
        'NPC内心戏与表面行为对比鲜明',
    ]
    for item in checklist_logic:
        add_paragraph(doc, f'☐ {item}')
    
    add_heading(doc, '5.3 数值平衡检查', 2)
    checklist_balance = [
        '各路径都能达成E1-E6',
        '无死局（每个CP至少2个可选选项）',
        '关系值变化合理（-2 ~ +2）',
        '廉洁值变化合理（-5 ~ +6）',
    ]
    for item in checklist_balance:
        add_paragraph(doc, f'☐ {item}')
    
    add_heading(doc, '5.4 文案质量检查', 2)
    checklist_quality = [
        '符合人物身份和场景',
        '选项模糊，不能一眼看出对错',
        '内心独白真实自然',
        '暗线片段有冲击力',
    ]
    for item in checklist_quality:
        add_paragraph(doc, f'☐ {item}')
    
    add_heading(doc, '5.5 教育效果检查', 2)
    checklist_education = [
        '一周目体验"温水煮青蛙"',
        '二周目看到暗线，恍然大悟',
        '三周目理解NPC内心，洞察人性',
        '成就系统激励反复游玩',
    ]
    for item in checklist_education:
        add_paragraph(doc, f'☐ {item}')
    
    doc.add_page_break()
    
    # ========== 审核记录 ==========
    add_heading(doc, '审核记录', 1)
    
    add_table(doc,
        ['审核人', '日期', '意见', '签字'],
        [
            ['', '', '', ''],
            ['', '', '', ''],
            ['', '', '', ''],
            ['', '', '', ''],
        ]
    )
    
    # 保存文档
    output_path = '《双节·关口》v2.0审核文档.docx'
    doc.save(output_path)
    print(f'Word document generated: {output_path}')

if __name__ == '__main__':
    main()
