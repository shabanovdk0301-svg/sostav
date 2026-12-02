# -*- coding: utf-8 -*-
"""Проверка файла группы: python3 tools/check_group.py groups.g_name   (запускать из каталога tools/)"""
import importlib, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lessonkit as K

name = sys.argv[1].replace("/", ".").replace(".py", "")
m = importlib.import_module(name)
errs, warns = [], []
LESSONS, ARTICLES = m.LESSONS, m.ARTICLES
GLOSS = getattr(m, "GLOSSARY", [])
nums = {a["num"] for a in ARTICLES}
SANC = re.compile(r"(лишени\w+\s+свободы|штраф|на срок|пожизненн|исправительн\w+ (работ|колон)|ограничени\w+ свободы|принудительн\w+ работ|\bлет\b.*наказани|наказани\w*.*\bлет\b)", re.I)
seen_q = set()
for L in LESSONS:
    ids = [s["id"] for s in L["steps"] if "id" in s]
    qs = [s for s in L["steps"] if "id" in s]
    if len(qs) < 4 or len(qs) > 6:
        errs.append("%s: вопросов %d (нужно 4–6)" % (L["id"], len(qs)))
    if len(L["articles"]) < 1 or any(a not in nums for a in L["articles"]):
        errs.append("%s: статья из articles нет в ARTICLES" % L["id"])
    kinds = [s["t"] for s in L["steps"]]
    GEN = getattr(m, "GENERAL", False)
    if not GEN and kinds.count("elements") != 1:
        errs.append("%s: нужен ровно один шаг elements" % L["id"])
    if not GEN and not any(s.get("label") == "Собери состав" for s in qs):
        warns.append("%s: нет вопроса «Собери состав»" % L["id"])
    if not any(s["t"] == "casus" for s in qs):
        warns.append("%s: нет казуса" % L["id"])
    answers = []
    for s in qs:
        o = s["options"]
        if s["id"] in seen_q:
            errs.append("дубль id " + s["id"])
        seen_q.add(s["id"])
        if not (3 <= len(o) <= 4) or len(set(o)) != len(o) or any(not x.strip() for x in o):
            errs.append("%s: плохие варианты" % s["id"])
        if not (0 <= s["answer"] < len(o)):
            errs.append("%s: answer вне диапазона" % s["id"])
        if len(s["why"]) < 40:
            errs.append("%s: слишком короткое пояснение" % s["id"])
        if s.get("label") == "Собери состав":
            if o != K.ELS:
                errs.append("%s: варианты Собери состав должны быть ELS" % s["id"])
        else:
            answers.append(s["answer"])
        # правдоподобие: верный вариант не должен быть заметно длиннее остальных
        if s.get("label") != "Собери состав":
            lens = [len(x) for x in o]
            if lens[s["answer"]] == max(lens) and max(lens) > 1.6 * (sum(lens) - max(lens)) / max(1, len(lens) - 1):
                warns.append("%s: верный вариант заметно длиннее остальных" % s["id"])
    for s in L["steps"]:
        txt = json_txt = repr(s)
        if SANC.search(txt) and not getattr(m, "SANCTIONS_OK", False):
            warns.append("%s: похоже на санкцию (%s)" % (L["id"], SANC.search(txt).group(0)))
        for q in re.findall(r"«([^»]{110,})»", txt):
            warns.append("%s: длинная цитата в кавычках" % L["id"])
for a in ARTICLES:
    if a["lesson"] not in {L["id"] for L in LESSONS}:
        errs.append("карточка %s: нет урока" % a["num"])
    if not a["parts"]:
        errs.append("карточка %s: нет частей" % a["num"])
for g in GLOSS:
    if "art" in g and g["art"] not in nums:
        warns.append("глоссарий: статья %s из другого файла? (%s)" % (g["art"], g["term"]))
print("уроков: %d, карточек: %d, терминов: %d, вопросов: %d" % (len(LESSONS), len(ARTICLES), len(GLOSS), len(seen_q)))
for w in warns:
    print("ПРЕДУПРЕЖДЕНИЕ:", w)
for e in errs:
    print("ОШИБКА:", e)
sys.exit(1 if errs else 0)
