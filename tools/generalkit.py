# -*- coding: utf-8 -*-
"""Набор для уроков Общей части («уроки по понятиям и нескольким статьям») в приложении «Состав».

В файле группы (tools/groups/g_a*.py) нужно указать GENERAL = True (валидатор тогда не требует шага elements).

    from generalkit import *
    GENERAL = True
    LESSONS = [general_lesson("a3-l1", "Название", ["20"], "Цель урока",
                steps=[R("Заголовок", ["абзац", {"list": ["пункт"]}], tip="подсказка")],
                questions=[Q.c(...), Q.k(...), Q.e(...)])]
    ARTICLES = [gcard("20", "Название статьи", "a3-l1", "Кратко", [("ч. 1", "текст")])]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lessonkit import Q, term, ELS, _read as R

SRC_HINT_G = "Изложение по открытому источнику (КонсультантПлюс, zakonrf.info; сверено 02.12.2026), не дословный текст. Сверьте с официальной редакцией."


def elements(h, items, tip=None):
    """Шаг «четыре элемента»: items — четыре кортежа (объект, объективная сторона, субъект, субъективная сторона) текстов."""
    keys = [("obj", "Объект", "Что охраняет закон?"), ("obs", "Объективная сторона", "Что произошло?"),
            ("sub", "Субъект", "Кто совершил?"), ("sbj", "Субъективная сторона", "Что было в голове?")]
    d = {"t": "elements", "h": h, "items": [{"k": k, "name": n, "q": q, "d": t} for (k, n, q), t in zip(keys, items)]}
    if tip:
        d["tip"] = tip
    return d


def general_lesson(lid_, title, articles, goal, steps, questions, minutes=7):
    qid = lid_.replace("-", "")
    out = list(steps)
    for i, q in enumerate(questions, 1):
        d = dict(q)
        d["id"] = "%sq%d" % (qid, i)
        out.append(d)
    return {"id": lid_, "title": title, "minutes": minutes, "articles": list(articles), "goal": goal, "steps": out}


def gcard(num, title, lesson, plain, parts):
    ps = []
    for p in parts:
        ps.append({"label": p[0], "text": p[1], "check": "todo", "paraphrase": True,
                   "hint": p[2] if len(p) > 2 else SRC_HINT_G})
    return {"num": num, "title": title, "lesson": lesson, "plain": plain, "parts": ps}
