# -*- coding: utf-8 -*-
"""Набор для уроков «разбор статьи» в приложении «Состав».

Использование в файле группы (tools/groups/g_*.py):

    import os, sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    from lessonkit import *

    LESSONS = [article_lesson("205.1", "Содействие террористической деятельности", intro=[...], obj="...", ...)]
    ARTICLES = [article_card("205.1", "Содействие террористической деятельности", plain="...", parts=[("ч. 1", "...")])]
    GLOSSARY = [term("Термин", "Определение", art="205.1")]

Факты о подследственности берутся из набора автоматически (jur_paras) — сочинять их не нужно.
Справка по статьям: python3 tools/lessonkit.py facts 205 205.1
"""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import content_b as _B

ELS = ["Объект", "Объективная сторона", "Субъект", "Субъективная сторона"]
SRC_HINT = "Изложение по открытому источнику (zakonrf.info, КонсультантПлюс; сверено 30.11.2026), не дословный текст. Сверьте с официальной редакцией."


def lid(num):
    return "f-" + num.replace(".", "_")


def _qid(num, i):
    return "f%s_q%d" % (num.replace(".", "_"), i)


# ------------------------------------------------------------------ вопросы
class Q:
    """Вопросы без id: id присваивает article_lesson."""

    @staticmethod
    def c(q, options, answer, why):
        """Обычный тест: вопрос, варианты (3–4), индекс верного (с нуля), пояснение."""
        return {"t": "choice", "label": "Проверка", "q": q, "options": options, "answer": answer, "why": why}

    @staticmethod
    def k(scenario, q, options, answer, why):
        """Казус: короткая ситуация + вопрос."""
        return {"t": "casus", "label": "Казус", "scenario": scenario, "q": q, "options": options, "answer": answer, "why": why}

    @staticmethod
    def e(fact, answer, why):
        """«Собери состав»: к какому элементу относится факт. answer: 0 объект, 1 объективная сторона, 2 субъект, 3 субъективная сторона."""
        return {"t": "choice", "label": "Собери состав", "q": "К какому элементу состава относится: «%s»?" % fact, "options": list(ELS), "answer": answer, "why": why}


# ------------------------------------------------------------------ подследственность (из ст. 151 УПК, сверено по двум источникам)
def _items(group):
    return {i["n"]: i.get("part", "") for g in group for i in g["items"]}


_J = _B.JURISDICTION
DIRECT = _items(_J["direct"])                          # п. 2 ч. 2
PERSON = {i["n"]: i.get("part", "") for i in _J["person"]["items"]}   # ч. 4
BORDER = {i["n"]: i.get("part", "") for i in _J["border"]["items"]}   # п. 3 ч. 3
BORDER_COND = {"200.1", "226.1", "256", "258.1", "260.1", "322.1"}    # «если выявлено органами ФСБ»
ALT = {"200.1": "ч. 1", "205.4": "", "205.5": "", "208": "", "215.4": "ч. 2 п. «а»", "226.1": "ч. 1.1, 2 и 3", "229.1": "", "274.1": ""}  # ч. 5 (только пересечения с ФСБ-перечнем)
CUSTOMS = {"200.1": ("ч. 1", ""), "226.1": ("ч. 1", " (если преступление выявлено таможенными органами)")}      # п. 9 ч. 3
LINKED = {"205.6": ""}                                 # ч. 6 (связанные дела)


def _of(part):
    return " (%s)" % part if part else ""


def jur_paras(num):
    out = []
    if num in DIRECT:
        p = DIRECT[num]
        t = "**Следствие ФСБ.** Статья названа в п. 2 ч. 2 ст. 151 УПК (прямая подследственность): предварительное следствие ведут следователи ФСБ."
        if p:
            t += " Названа не вся статья, а %s; остальные части в этом перечне не значатся." % p
        out.append(t)
    if num in PERSON:
        out.append("**По лицу (ч. 4 ст. 151 УПК).** Если обвиняются лица, указанные в подп. «в» п. 1 ч. 2 ст. 151, следствие тоже производят следователи ФСБ%s." % (" (только %s)" % PERSON[num] if PERSON[num] else ""))
    if num in BORDER:
        p = BORDER[num]
        t = "**Дознание пограничных органов ФСБ (п. 3 ч. 3 ст. 151 УПК).** По%s ведут дознание дознаватели пограничных органов ФСБ" % (" " + p + " статьи" if p else " статье")
        t += (", если преступление выявлено органами ФСБ." if num in BORDER_COND else " (в п. 3 ч. 3 условие о выявлении к этой статье не относится).")
        out.append(t)
    if num in CUSTOMS:
        out.append("**Таможенные органы (п. 9 ч. 3 ст. 151 УПК).** Дознаватели таможенных органов ведут дознание по %s ст. %s%s." % (CUSTOMS[num][0], num, CUSTOMS[num][1]))
    if num in ALT:
        p = ALT[num]
        out.append("**Альтернативная подследственность (ч. 5 ст. 151 УПК).** Статья%s есть в перечне ч. 5: следствие может вести и орган, выявивший преступление." % _of(p))
    if num in LINKED:
        out.append("**Связанные дела (ч. 6 ст. 151 УПК).** Статья названа в ч. 6: дело ведёт орган, к чьей подследственности относится связанное преступление.")
    if not out:
        out.append("Прямой подследственности ФСБ по этой статье в перечнях, которые есть в курсе, нет.")
    return out


def jur_text(num):
    return " ".join(jur_paras(num))


# ------------------------------------------------------------------ сборщики
def _read(h, p, tip=None):
    d = {"t": "read", "h": h, "p": list(p)}
    if tip:
        d["tip"] = tip
    return d


def article_lesson(num, title, intro, obj, obs, sub, sbj, key_points, distinctions, questions,
                   minutes=7, goal=None, tip=None, notes=None, jur_extra=None):
    """Урок «разбор статьи».

    intro        — 1–3 абзаца: что запрещает статья простыми словами (без санкций);
    obj/obs/sub/sbj — 1–3 предложения на элемент состава (объект, объективная сторона, субъект, субъективная сторона);
    key_points   — список пунктов: ключевые понятия, части статьи, примечания;
    distinctions — список строк «**От ст. N.** чем отличается» (2–3);
    questions    — 4–5 штук из Q.c / Q.k / Q.e;
    notes        — необязательно: список {"h": .., "p": [..], "tip": ..} для дополнительных шагов чтения;
    jur_extra    — необязательно: дополнительное предложение о подследственности.
    """
    L = lid(num)
    jp = jur_paras(num) + ([jur_extra] if jur_extra else [])
    steps = [
        _read("Суть статьи и подследственность", list(intro) + jp, tip),
        {"t": "elements", "h": "Четыре элемента состава", "items": [
            {"k": "obj", "name": "Объект", "q": "Что охраняет статья?", "d": obj},
            {"k": "obs", "name": "Объективная сторона", "q": "Что и как сделано?", "d": obs},
            {"k": "sub", "name": "Субъект", "q": "Кто совершает?", "d": sub},
            {"k": "sbj", "name": "Субъективная сторона", "q": "С каким намерением?", "d": sbj}]},
        _read("Ключевые признаки", [{"list": list(key_points)}]),
    ]
    for n in notes or []:
        steps.append(_read(n["h"], n["p"], n.get("tip")))
    if distinctions:
        steps.append(_read("Чем отличается от смежных составов", [{"list": list(distinctions)}]))
    for i, q in enumerate(questions, 1):
        d = dict(q)
        d["id"] = _qid(num, i)
        steps.append(d)
    return {"id": L, "title": "Ст. %s. %s" % (num, title), "minutes": minutes, "articles": [num],
            "goal": goal or "Разобрать состав ст. %s по четырём элементам, знать, кто её расследует, и отличать её от смежных составов." % num,
            "steps": steps}


def article_card(num, title, plain, parts):
    """Карточка статьи для «Справочника». parts: список (метка, текст) или (метка, текст, подсказка)."""
    ps = []
    for p in parts:
        label, text = p[0], p[1]
        hint = p[2] if len(p) > 2 else SRC_HINT
        ps.append({"label": label, "text": text, "check": "todo", "paraphrase": True, "hint": hint})
    return {"num": num, "title": title, "lesson": lid(num), "plain": plain, "parts": ps}


def term(name, definition, art=None):
    d = {"term": name, "def": definition}
    if art:
        d["art"] = art
    return d


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "facts":
        for n in sys.argv[2:]:
            print("== ст. %s ==" % n)
            for p in jur_paras(n):
                print("  " + p)
    else:
        print(__doc__)
