#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
生成《双节·关口》v3.0 审核Word文档
包含：重构后的全部章节、暗线片段、NPC内心戏、锁定机制说明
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
    run = title.add_run('《双节·关口》v3.0 审核文档')
    set_chinese_font(run, '黑体', 22)
    run.bold = True
    
    doc.add_paragraph()
    
    info = doc.add_paragraph()
    info.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = info.add_run('警示教育互动游戏\n剧本重构版\n\n2026年9月9日')
    set_chinese_font(run, '宋体', 14)
    
    doc.add_page_break()
    
    # ========== 目录 ==========
    add_heading(doc, '目录', 1)
    toc_items = [
        '一、重构说明',
        '二、锁定机制设计',
        '三、全部章节内容（36个选择点）',
        '四、暗线片段（8个）',
        '五、NPC内心戏（15条）',
        '六、审核清单',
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
    add_table(doc,
        ['规则', '名称', '触发条件', '锁定效果'],
        [
            ['a', '人情债务', 'CP2-3=B/C', '解锁CP4-1嵌套子选项'],
            ['b', '钱芳线', 'CP3-3=B/C', 'CP4-5/CP5-4切换情境'],
            ['c', '退路焊死', '深陷≥4', '锁定CP4-1/2/3的A选项'],
            ['d', '清廉线', '无标志+廉洁值≥80', '围猎方退散'],
            ['e', '面子锁定', 'CP1-3=A/C', 'CP2-2B"直接拒绝"锁定'],
            ['f', '人情锁定', 'CP2-2B=A', 'CP4-2A"严词拒绝"锁定'],
            ['g', '从众锁定', '从众≥2次', 'CP3-4"划清界限"锁定'],
            ['h', '家庭锁定', '妻子怀疑≥3', 'CP5-2B"继续隐瞒"锁定'],
        ]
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
    add_heading(doc, '三、全部章节内容（36个选择点）', 1)
    
    for ch_num in range(1, 6):
        chapter_file = f'content/v3/chapters/chapter{ch_num}.json'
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
            
            # 细节提示
            if 'detail' in cp:
                add_paragraph(doc, f'【你注意到】{cp["detail"]}', italic=True, size=9)
                doc.add_paragraph()
            
            # 选项
            add_paragraph(doc, '【选项】', bold=True)
            for opt in cp.get('options', []):
                opt_type = {'green': '🟢 克制', 'yellow': '🟡 轻妥协', 'orange': '🟠 深陷'}.get(opt['type'], opt['type'])
                add_paragraph(doc, f'{opt["id"]}. {opt_type}', bold=True)
                add_paragraph(doc, f'   {opt["text"]}')
                
                # 内心独白
                if 'innerThought' in opt:
                    add_paragraph(doc, f'   【内心独白】{opt["innerThought"]}', italic=True, size=9)
                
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
                
                # 锁定
                if 'lockedBy' in opt:
                    add_paragraph(doc, f'   锁定: 规则{", ".join(opt["lockedBy"])}', italic=True, size=9)
                
                doc.add_paragraph()
            
            # 条件
            if 'presentIf' in cp:
                add_paragraph(doc, f'【触发条件】{cp["presentIf"]}', italic=True, size=9)
            if 'skipIf' in cp:
                add_paragraph(doc, f'【跳过条件】{cp["skipIf"]}', italic=True, size=9)
            if 'branch' in cp:
                add_paragraph(doc, f'【分支条件】{cp["branch"]}', italic=True, size=9)
            
            # 后果
            if 'consequence' in cp:
                add_paragraph(doc, f'【后果】{cp["consequence"]["hint"]}', italic=True, size=9)
                add_paragraph(doc, f'【锁定影响】{cp["consequence"]["lockingImpact"]}', italic=True, size=9)
            
            doc.add_paragraph()
        
        doc.add_page_break()
    
    # ========== 四、暗线片段 ==========
    add_heading(doc, '四、暗线片段（8个）', 1)
    
    try:
        darklines = load_json('content/v3/darklines/darklines.json')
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
    
    # ========== 五、NPC内心戏 ==========
    add_heading(doc, '五、NPC内心戏（15条）', 1)
    
    try:
        innervoice = load_json('content/v3/innerVoice/innerVoice.json')
        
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
    
    # ========== 六、审核清单 ==========
    add_heading(doc, '六、审核清单', 1)
    
    add_heading(doc, '6.1 政治敏感性检查', 2)
    checklist_political = [
        '无不当言论',
        '符合党纪国法',
        '无娱乐化违纪',
        '无低俗内容',
    ]
    for item in checklist_political:
        add_paragraph(doc, f'☐ {item}')
    
    add_heading(doc, '6.2 逻辑一致性检查', 2)
    checklist_logic = [
        '前后选择有因果链',
        '多轮对话自然流畅',
        '暗线与明线一致',
        'NPC内心戏与表面行为对比鲜明',
    ]
    for item in checklist_logic:
        add_paragraph(doc, f'☐ {item}')
    
    add_heading(doc, '6.3 数值平衡检查', 2)
    checklist_balance = [
        '各路径都能达成E1-E6',
        '无死局（每个CP至少2个可选选项）',
        '关系值变化合理（-2 ~ +2）',
        '廉洁值变化合理（-5 ~ +5）',
    ]
    for item in checklist_balance:
        add_paragraph(doc, f'☐ {item}')
    
    add_heading(doc, '6.4 文案质量检查', 2)
    checklist_quality = [
        '符合人物身份和场景',
        '选项模糊，不能一眼看出对错',
        '内心独白真实自然',
        '暗线片段有冲击力',
    ]
    for item in checklist_quality:
        add_paragraph(doc, f'☐ {item}')
    
    add_heading(doc, '6.5 教育效果检查', 2)
    checklist_education = [
        '一周目体验"温水煮青蛙"',
        '二周目看到暗线，恍然大悟',
        '三周目理解NPC内心，洞察人性',
        '锁定机制增强代入感',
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
    output_path = '《双节·关口》v3.2审核文档.docx'
    doc.save(output_path)
    print(f'Word document generated: {output_path}')

if __name__ == '__main__':
    main()
