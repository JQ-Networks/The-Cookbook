---
title: 菜名
date: 2026-01-01 12:00:00     # hexo new 会自动填
tags:                          # 作者（首页「作者」筛选用）
  - JQ
  - 77
categories:                    # 分类（首页「分类」筛选用）；写多个会变成父子分类
  - 炖菜
# 以下都是可选的，不写也行：
# cover: 封面.jpg                 # 卡片封面，默认用正文第一张图
# time: 1 小时                    # 信息栏里的用时文字，默认取「## 用时」段落
# minutes: 60                     # 卡片角标和用时筛选用的总分钟数，默认按流程图算
# servings: 2-3 人份
# description: 一句话介绍，显示在标题下面
---

<!-- 下面几个二级标题是固定的，主题会按标题名自动排版：
     ## Author  → 显示在标题下的信息栏
     ## 成品    → 顶部大图（可以放多张，左右滑动）
     ## 用时    → 信息栏 + 卡片角标
     ## 配料表  → 左侧可打勾的配料卡片
     其他标题（比如 ## 制作过程）按顺序显示在右侧正文 -->

## Author

Post: JQ
Recipe: 77

## 成品

![成品](xxx.jpeg)

## 用时

1 小时

## 配料表

1. 主料 500g
2. 姜 10g

<!-- 照片放在同名文件夹 source/_posts/菜名/ 里，正文直接写文件名。
     步骤里写「煮 10 分钟」「1.5h」这类时长，网页上会自动变成可点的计时器。 -->

## 制作过程

### 流程

```mermaid
gantt
    title 总流程
    dateFormat  HH:mm
    axisFormat %H:%M
    section High Level
    备菜               :crit, a, 00:00, 10m
    做菜               :crit, b, after a, 50m

    section Detailed View
    预处理             :a1, 00:00, 10m
    煎                 :a2, after a1, 5m
    炖                 :a3, after a2, 30m
```

### 文字版

1. 第一步
2. 第二步
