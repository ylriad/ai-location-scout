"""
Tool: generate_report
Calls the Anthropic Claude API to produce a polished, human-readable analysis
of the top 3 ranked locations, including ROI estimates.

Falls back to a rich template-based report when the API key is absent.
"""

import logging
import os

import anthropic

from app.tools.scoring import calc_roi

logger = logging.getLogger(__name__)

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
CLAUDE_MODEL      = os.getenv("CLAUDE_MODEL", "claude-sonnet-5-5")


# ---------------------------------------------------------------------------
# Prompt builder
# ---------------------------------------------------------------------------

def _build_prompt(
    top3:           list[dict],
    business_type:  str,
    city:           str,
    budget:         float,
    area_size:      int,
    lang:           str = "en",
) -> str:
    location_blocks = []
    for idx, loc in enumerate(top3, 1):
        score_info = loc.get("score_result", {})
        rent_info  = loc.get("rent_result",  {})
        traffic    = loc.get("traffic_result", {})
        comp       = loc.get("competitor_result", {})
        roi        = calc_roi(traffic.get("score", 50), rent_info.get("avg_rent_kzt", 0) or 0, budget, business_type)

        block = f"""
### Location #{idx}: {loc.get('name', 'Unnamed')}
- **Address**: {loc.get('address', 'N/A')}
- **Coordinates**: ({loc.get('lat')}, {loc.get('lng')})
- **Final Score**: {score_info.get('final_score', 'N/A')}/100 ({score_info.get('label', '')})
- **Score Breakdown**:
  - Traffic Score: {score_info.get('breakdown', {}).get('traffic_score', {}).get('raw', 'N/A')}/100 (weight 35%)
  - Competitor Gap: {score_info.get('breakdown', {}).get('competitor_gap', {}).get('raw', 'N/A')}/100 (weight 25%)
  - Rent Affordability: {score_info.get('breakdown', {}).get('rent_affordable', {}).get('raw', 'N/A')}/100 (weight 20%)
  - Demographics Fit: {score_info.get('breakdown', {}).get('demographics_fit', {}).get('raw', 'N/A')}/100 (weight 20%)
- **Est. Monthly Rent**: {rent_info.get('avg_rent_kzt', 'N/A')} KZT (range {rent_info.get('min_rent_kzt', 'N/A')}–{rent_info.get('max_rent_kzt', 'N/A')} KZT)
- **Nearby Competitors**: {comp.get('count') if comp.get('count') is not None else 'no 2GIS data (average used)'} within {comp.get('radius_m', 1000)} m
- **Foot Traffic score**: {traffic.get('score', 'N/A')}/100 ({'AVERAGE – no 2GIS data for this point' if traffic.get('estimated') else traffic.get('source', '')})
- **Pre-computed ROI**: revenue {roi['monthly_revenue']:,.0f} KZT/mo, profit {roi['monthly_profit']:,.0f} KZT/mo, annual ROI {roi['annual_roi_pct']}%
"""
        location_blocks.append(block)

    locations_text = "\n".join(location_blocks)

    lang_code = lang.lower() if lang else "en"
    if lang_code == "ru":
        lang_instruction = "CRITICAL REQUIREMENT: Write the entire report in Russian (на русском языке)."
    elif lang_code == "kk":
        lang_instruction = "CRITICAL REQUIREMENT: Write the entire report in Kazakh (қазақ тілінде)."
    else:
        lang_instruction = "CRITICAL REQUIREMENT: Write the entire report in English."

    return f"""You are a senior business analytics consultant specialising in retail and hospitality site selection in Central Asia.

A client wants to open a **{business_type}** in **{city}**.
- **Monthly budget**: {budget} KZT
- **Desired properties size**: {area_size} m²

Below are the top 3 candidate locations scored by our AI location-scout system:

{locations_text}

{lang_instruction}

Please write a concise yet comprehensive business report (600–900 words) covering:

1. **Executive Summary** – which location is the best pick and why.
2. **Foot Traffic & Competitors (2GIS)** – analyse how business density around each point and the number of nearby competitors affect viability.
3. **District Profile & Rent (Krisha.kz)** – weigh the district's income profile (modelled estimate) against the actual listed rent.
4. **ROI Estimates** – use exactly the pre-computed ROI figures given for each location above (do not recalculate them); briefly explain what drives them.
5. **Final Recommendation** – decisive one-paragraph recommendation with the top location.

Data sources: 2GIS Catalog API (business density, competitors), Krisha.kz (listings and rent), modelled district demographics. Do not mention Google Maps or the US Census. If a value is marked AVERAGE, say plainly that it is an average estimate, not measured data.

Write in a professional, confident tone suitable for an investor deck.
Use markdown headers and bullet points for clarity.
"""


# ---------------------------------------------------------------------------
# Fallback template
# ---------------------------------------------------------------------------

_TEMPLATE_TEXT = {
    "en": {
        "title": "Business Location Scout Report",
        "business_type": "Business type", "city": "City", "budget": "Budget",
        "per_month": "KZT/mo", "area": "Area",
        "top": "Top {n} recommended locations",
        "location": "Location", "score": "Score", "address": "Address",
        "factor": "Factor", "weight": "Weight",
        "traffic": "Foot traffic", "competitors": "Competitor gap",
        "rent": "Rent affordability", "demographics": "Demographics fit",
        "rent_line": "Rent", "roi": "Annual ROI",
        "revenue": "Monthly revenue", "costs": "Monthly costs (rent + operations)",
        "profit": "Monthly profit",
        "footer": "Report generated by LocationScoutAgent. Scores are estimates; "
                  "do on-site due diligence before investing.",
    },
    "ru": {
        "title": "Отчёт по подбору локации для бизнеса",
        "business_type": "Тип бизнеса", "city": "Город", "budget": "Бюджет",
        "per_month": "KZT/мес", "area": "Площадь",
        "top": "Лучшие локации: {n}",
        "location": "Локация", "score": "Балл", "address": "Адрес",
        "factor": "Фактор", "weight": "Вес",
        "traffic": "Пешеходный трафик", "competitors": "Свободная ниша (конкуренты)",
        "rent": "Доступность аренды", "demographics": "Соответствие демографии",
        "rent_line": "Аренда", "roi": "Годовой ROI",
        "revenue": "Выручка в месяц", "costs": "Расходы в месяц (аренда + операционные)",
        "profit": "Прибыль в месяц",
        "footer": "Отчёт сформирован LocationScoutAgent. Баллы — оценочные; "
                  "перед вложениями проверьте помещение на месте.",
    },
    "kk": {
        "title": "Бизнеске орын таңдау есебі",
        "business_type": "Бизнес түрі", "city": "Қала", "budget": "Бюджет",
        "per_month": "KZT/ай", "area": "Ауданы",
        "top": "Үздік орындар: {n}",
        "location": "Орын", "score": "Балл", "address": "Мекенжай",
        "factor": "Фактор", "weight": "Салмағы",
        "traffic": "Жаяу жүргіншілер ағыны", "competitors": "Бос нарық (бәсекелестер)",
        "rent": "Жалдау қолжетімділігі", "demographics": "Демографиялық сәйкестік",
        "rent_line": "Жалдау", "roi": "Жылдық ROI",
        "revenue": "Айлық түсім", "costs": "Айлық шығын (жалдау + операциялық)",
        "profit": "Айлық пайда",
        "footer": "Есепті LocationScoutAgent жасады. Баллдар — болжамды бағалау; "
                  "инвестиция салмас бұрын орынды өзіңіз тексеріңіз.",
    },
}

_LOCKED_REPORT = {
    "en": "# 🔒 AI Report Locked\nSign in to unlock the full investor-ready report, "
          "foot-traffic analytics, competitor gap metrics and district profiles.",
    "ru": "# 🔒 AI-отчёт закрыт\nВойдите в аккаунт, чтобы открыть полный отчёт для инвестора, "
          "аналитику пешеходного трафика, конкурентов и профиль района.",
    "kk": "# 🔒 AI есебі жабық\nИнвесторға арналған толық есепті, жаяу жүргіншілер ағынын, "
          "бәсекелестер талдауын және аудан профилін ашу үшін аккаунтқа кіріңіз.",
}


def _lang(lang: str | None) -> str:
    code = (lang or "en").lower()
    return code if code in _TEMPLATE_TEXT else "en"


def locked_report(lang: str = "en") -> str:
    """Placeholder report shown to demo visitors."""
    return _LOCKED_REPORT[_lang(lang)]


def _template_report(
    top3:            list[dict],
    business_type:   str,
    city:            str,
    budget:          float,
    area_size:       int,
    lang:            str = "en",
) -> str:
    from app.i18n.terms import get_display_label
    t = _TEMPLATE_TEXT[_lang(lang)]
    biz_label = get_display_label(business_type, "business_type", _lang(lang))
    city_label = get_display_label(city, "city", _lang(lang))
    lines = [
        f"# {t['title']}",
        f"**{t['business_type']}**: {biz_label}  |  **{t['city']}**: {city_label}  |  "
        f"**{t['budget']}**: {budget:,.0f} {t['per_month']}  |  **{t['area']}**: {area_size} m²",
        "",
        "---",
        "",
        f"## {t['top'].format(n=len(top3))}",
        "",
    ]
    for idx, loc in enumerate(top3, 1):
        sr  = loc.get("score_result", {})
        rr  = loc.get("rent_result",  {})
        tr  = loc.get("traffic_result", {})
        bd  = sr.get("breakdown", {})

        # ROI – same formula as the result cards
        roi = calc_roi(tr.get("score", 50), rr.get("avg_rent_kzt", 0) or 0, budget, business_type)
        avg_rent = rr.get("avg_rent_kzt")
        rent_str = f"~{avg_rent:,.0f} {t['per_month']}" if isinstance(avg_rent, (int, float)) else "N/A"

        lines += [
            f"### #{idx} – {loc.get('name', t['location'])} "
            f"({t['score']}: {sr.get('final_score', 'N/A')}/100)",
            f"**{t['address']}**: {loc.get('address', 'N/A')}",
            "",
            f"| {t['factor']} | {t['score']} | {t['weight']} |",
            "|--------|-------|--------|",
            f"| 🚶 {t['traffic']} | {bd.get('traffic_score',{}).get('raw','N/A')}/100 | 35% |",
            f"| 🏪 {t['competitors']} | {bd.get('competitor_gap',{}).get('raw','N/A')}/100 | 25% |",
            f"| 💰 {t['rent']} | {bd.get('rent_affordable',{}).get('raw','N/A')}/100 | 20% |",
            f"| 👥 {t['demographics']} | {bd.get('demographics_fit',{}).get('raw','N/A')}/100 | 20% |",
            "",
            f"**{t['rent_line']}**: {rent_str}  |  **{t['roi']}**: {roi['annual_roi_pct']:.1f}%",
            "",
            f"- {t['revenue']}: {roi['monthly_revenue']:,.0f} KZT",
            f"- {t['costs']}: {roi['monthly_cost']:,.0f} KZT",
            f"- {t['profit']}: {roi['monthly_profit']:,.0f} KZT",
            f"- **{t['roi']}: {roi['annual_roi_pct']:.1f}%**",
            "",
            "---",
            "",
        ]

    lines.append(f"*{t['footer']}*")
    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

async def generate_report(
    top3_locations:  list[dict],
    business_type:   str   = "coffee shop",
    city:            str   = "Almaty",
    budget:          float = 10_000,
    area_size:       int   = 50,
    lang:            str   = "en",
) -> dict:
    """
    Returns:
      - report_md : str    full markdown report
      - source    : 'claude' | 'template'
    """
    if not ANTHROPIC_API_KEY:
        logger.warning("ANTHROPIC_API_KEY not set – using template-based report.")
        report = _template_report(top3_locations, business_type, city, budget, area_size, lang=lang)
        return {"report_md": report, "source": "template"}

    try:
        client  = anthropic.AsyncAnthropic(api_key=ANTHROPIC_API_KEY)
        prompt  = _build_prompt(top3_locations, business_type, city, budget, area_size, lang=lang)
        message = await client.messages.create(
            model       = CLAUDE_MODEL,
            max_tokens  = 4096,
            messages    = [{"role": "user", "content": prompt}],
        )
        report = message.content[0].text
        return {"report_md": report, "source": "claude"}

    except Exception as exc:
        logger.error("Claude API error: %s – falling back to template.", exc)
        report = _template_report(top3_locations, business_type, city, budget, area_size, lang=lang)
        return {"report_md": report, "source": "template_fallback"}
