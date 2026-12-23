import csv
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List
from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.charts.piecharts import Pie
from reportlab.graphics.shapes import Drawing, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy.orm import Session, joinedload
from app.analytics.dashboard import (
    get_dashboard_summary,
    get_platform_breakdown,
    get_sentiment_summary,
)
from app.core.config import settings
from app.models.models import Brand, Competitor, Mention


# SocRep brand colors for PDF
ROSE_PRIMARY = colors.HexColor("#D94F87")
ROSE_SOFT = colors.HexColor("#F8EAF1")
ROSE_TINT = colors.HexColor("#FBEFF4")
TEXT_DARK = colors.HexColor("#392B35")
TEXT_MUTED = colors.HexColor("#8C7584")
GREEN_OK = colors.HexColor("#65B89C")
GOLD_WARN = colors.HexColor("#E7B66F")
RED_NEG = colors.HexColor("#D75B70")
BORDER_SOFT = colors.HexColor("#EBD4DF")


def _safe_filename(prefix: str, ext: str) -> Path:
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S_%f")
    safe = "".join(c if c.isalnum() or c in ("-", "_") else "_" for c in prefix.lower())[:40]
    return settings.REPORTS_DIR / f"{safe}_{ts}.{ext}"


def _build_insights(summary: Dict[str, Any], platforms: List[Dict[str, Any]]) -> List[str]:
    kpis = summary["kpis"]
    insights = []
    pos = kpis["positive_sentiment"]["value"]
    neg = kpis["negative_sentiment"]["value"]
    total = kpis["total_mentions"]["value"]
    eng_rate = kpis["engagement_rate"]["value"]

    insights.append(
        f"Tracked {total:,} brand mentions with a {pos:.1f}% positive sentiment share and "
        f"{neg:.1f}% negative share (engagement rate: {eng_rate:.2f}%)."
    )
    if kpis["total_mentions"]["change_pct"] >= 0:
        insights.append(
            f"Conversation volume increased by {kpis['total_mentions']['change_pct']:.1f}% compared to the prior period."
        )
    else:
        insights.append(
            f"Conversation volume declined by {abs(kpis['total_mentions']['change_pct']):.1f}% compared to the prior period."
        )

    active_plats = [p for p in platforms if p["mentions"] > 0]
    if active_plats:
        top_p = max(active_plats, key=lambda x: x["engagement"])
        insights.append(
            f"{top_p['platform']} drove the highest engagement ({top_p['engagement']:,} total interactions, "
            f"{top_p['positive_pct']:.1f}% positive)."
        )
        worst_p = max(active_plats, key=lambda x: x["negative_pct"])
        if worst_p["negative_pct"] > 0:
            insights.append(
                f"{worst_p['platform']} showed the highest negative share ({worst_p['negative_pct']:.1f}%) — prioritize review."
            )
    if summary.get("is_demo_present"):
        insights.append(
            "Note: This report includes labeled sample/demo data processed via the TextBlob baseline sentiment engine."
        )
    return insights


def _make_sentiment_pie(dist: List[Dict[str, Any]]) -> Drawing:
    d = Drawing(460, 145)
    d.add(String(12, 128, "Sentiment Distribution", fontName="Helvetica-Bold", fontSize=11, fillColor=TEXT_DARK))
    pie = Pie()
    pie.x = 24
    pie.y = 14
    pie.width = 100
    pie.height = 100
    values = [max(0, item["value"]) for item in dist]
    if sum(values) == 0:
        values = [1, 1, 1]
    pie.data = values
    pie.slices[0].fillColor = GREEN_OK
    pie.slices[1].fillColor = GOLD_WARN
    pie.slices[2].fillColor = RED_NEG
    pie.slices.strokeColor = colors.white
    pie.slices.strokeWidth = 1.5
    d.add(pie)

    # Legend
    y_cursor = 88
    legend_colors = [GREEN_OK, GOLD_WARN, RED_NEG]
    for idx, item in enumerate(dist):
        d.add(String(160, y_cursor, "■", fontName="Helvetica-Bold", fontSize=12, fillColor=legend_colors[idx]))
        d.add(
            String(
                176,
                y_cursor + 1,
                f"{item['name']}: {item['value']} mentions ({item['percentage']:.1f}%)",
                fontName="Helvetica",
                fontSize=9.5,
                fillColor=TEXT_DARK,
            )
        )
        y_cursor -= 22
    return d


def _make_platform_bar(platforms: List[Dict[str, Any]]) -> Drawing:
    d = Drawing(480, 165)
    d.add(String(12, 148, "Mentions by Platform", fontName="Helvetica-Bold", fontSize=11, fillColor=TEXT_DARK))
    chart = VerticalBarChart()
    chart.x = 45
    chart.y = 28
    chart.width = 410
    chart.height = 105
    data_vals = [p["mentions"] for p in platforms] or [0]
    chart.data = [data_vals]
    chart.categoryAxis.categoryNames = [p["platform"] for p in platforms] or ["None"]
    chart.bars[0].fillColor = ROSE_PRIMARY
    chart.bars[0].strokeColor = ROSE_PRIMARY
    chart.valueAxis.valueMin = 0
    max_val = max(data_vals) if data_vals else 10
    chart.valueAxis.valueMax = max(10, int(max_val * 1.25))
    chart.categoryAxis.labels.fontSize = 8.5
    chart.valueAxis.labels.fontSize = 8
    chart.categoryAxis.labels.fillColor = TEXT_DARK
    chart.valueAxis.labels.fillColor = TEXT_MUTED
    d.add(chart)
    return d


def generate_report_file(
    db: Session,
    brand: Brand,
    title: str,
    report_type: str,
    fmt: str,
    date_from: datetime,
    date_to: datetime,
) -> Dict[str, Any]:
    days = max(1, (date_to - date_from).days)
    summary = get_dashboard_summary(db, brand, days=days, date_from=date_from, date_to=date_to)
    platforms = get_platform_breakdown(db, brand, days=days, date_from=date_from, date_to=date_to)["platforms"]
    sentiment_info = get_sentiment_summary(db, brand, days=days, date_from=date_from, date_to=date_to)
    competitors = db.query(Competitor).filter(Competitor.brand_id == brand.id).all()
    insights = _build_insights(summary, platforms)

    mentions = (
        db.query(Mention)
        .options(joinedload(Mention.sentiment_analysis))
        .filter(
            Mention.brand_id == brand.id,
            Mention.posted_at >= date_from,
            Mention.posted_at <= date_to,
        )
        .order_by(Mention.posted_at.desc())
        .all()
    )

    file_path = _safe_filename(f"socrep_{report_type}_{brand.name}", fmt)

    if fmt == "csv":
        with file_path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            if report_type == "competitor":
                writer.writerow(["Brand", "Mentions", "Positive %", "Neutral %", "Negative %", "Engagement", "Reach", "Demo Data"])
                writer.writerow([
                    brand.name,
                    summary["kpis"]["total_mentions"]["value"],
                    summary["kpis"]["positive_sentiment"]["value"],
                    summary["sentiment_distribution"][1]["percentage"],
                    summary["kpis"]["negative_sentiment"]["value"],
                    summary["engagement_totals"]["total"],
                    summary["kpis"]["total_reach"]["value"],
                    summary["is_demo_present"],
                ])
                for c in competitors:
                    writer.writerow([c.name, c.total_mentions, c.positive_pct, c.neutral_pct, c.negative_pct, c.total_engagement, c.total_reach, c.is_demo])
            elif report_type == "platform":
                writer.writerow(["Platform", "Mentions", "Positive %", "Neutral %", "Negative %", "Likes", "Shares", "Comments", "Engagement", "Reach", "Engagement Rate %"])
                for p in platforms:
                    writer.writerow([p["platform"], p["mentions"], p["positive_pct"], p["neutral_pct"], p["negative_pct"], p["likes"], p["shares"], p["comments"], p["engagement"], p["reach"], p["engagement_rate"]])
            else:
                writer.writerow(["ID", "Date", "Platform", "Username", "Sentiment", "Polarity", "Subjectivity", "Topic", "Likes", "Shares", "Comments", "Reach", "Engagement", "Source", "Demo", "Text"])
                for m in mentions:
                    sa = m.sentiment_analysis
                    writer.writerow([
                        m.id,
                        m.posted_at.isoformat(),
                        m.platform,
                        m.username,
                        sa.sentiment if sa else "Neutral",
                        sa.polarity if sa else 0.0,
                        sa.subjectivity if sa else 0.0,
                        m.topic,
                        m.likes,
                        m.shares,
                        m.comments,
                        m.reach,
                        m.engagement_count,
                        m.source,
                        m.is_demo,
                        m.text.replace("\n", " "),
                    ])
    else:
        doc = SimpleDocTemplate(
            str(file_path),
            pagesize=letter,
            rightMargin=0.6 * inch,
            leftMargin=0.6 * inch,
            topMargin=0.55 * inch,
            bottomMargin=0.55 * inch,
        )
        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            "SocRepTitle", parent=styles["Heading1"], fontSize=20, textColor=TEXT_DARK, spaceAfter=4
        )
        subtitle_style = ParagraphStyle(
            "SocRepSub", parent=styles["Normal"], fontSize=10, textColor=TEXT_MUTED, spaceAfter=12
        )
        section_style = ParagraphStyle(
            "SocRepSec", parent=styles["Heading2"], fontSize=12.5, textColor=ROSE_PRIMARY, spaceBefore=12, spaceAfter=6
        )
        body_style = ParagraphStyle(
            "SocRepBody", parent=styles["Normal"], fontSize=9.2, textColor=TEXT_DARK, leading=13, spaceAfter=4
        )

        story = [
            Paragraph(f"SocRep — {title}", title_style),
            Paragraph(
                f"Brand: <b>{brand.name}</b> &nbsp;|&nbsp; Report Type: <b>{report_type.title()}</b> &nbsp;|&nbsp; "
                f"Window: {date_from.strftime('%b %d, %Y')} – {date_to.strftime('%b %d, %Y')} &nbsp;|&nbsp; "
                f"Mode: <b>{'DEMO / SAMPLE INCLUDED' if summary['is_demo_present'] else 'LIVE DATA'}</b>",
                subtitle_style,
            ),
        ]

        # KPI Summary Grid
        kpis = summary["kpis"]
        kpi_data = [
            ["Total Mentions", "Positive %", "Negative %", "Engagement Rate", "Total Reach", "Active Alerts"],
            [
                f"{kpis['total_mentions']['value']:,}",
                f"{kpis['positive_sentiment']['value']:.1f}%",
                f"{kpis['negative_sentiment']['value']:.1f}%",
                f"{kpis['engagement_rate']['value']:.2f}%",
                f"{kpis['total_reach']['value']:,}",
                f"{kpis['active_alerts']['value']}",
            ],
            [
                f"{kpis['total_mentions']['change_pct']:+.1f}% vs prev",
                f"{kpis['positive_sentiment']['change_pct']:+.1f} pp",
                f"{kpis['negative_sentiment']['change_pct']:+.1f} pp",
                f"{kpis['engagement_rate']['change_pct']:+.2f} pp",
                f"{kpis['total_reach']['change_pct']:+.1f}% vs prev",
                "Open issues",
            ],
        ]
        kpi_table = Table(kpi_data, colWidths=[1.2 * inch] * 6)
        kpi_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), ROSE_SOFT),
            ("BACKGROUND", (0, 1), (-1, 2), colors.white),
            ("TEXTCOLOR", (0, 0), (-1, 0), TEXT_MUTED),
            ("TEXTCOLOR", (0, 1), (-1, 1), TEXT_DARK),
            ("TEXTCOLOR", (0, 2), (-1, 2), ROSE_PRIMARY),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, 0), 8),
            ("FONTSIZE", (0, 1), (-1, 1), 13),
            ("FONTSIZE", (0, 2), (-1, 2), 7.5),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("TOPPADDING", (0, 0), (-1, -1), 7),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ("GRID", (0, 0), (-1, -1), 0.5, BORDER_SOFT),
        ]))
        story.append(kpi_table)
        story.append(Spacer(1, 10))

        # Key Insights
        story.append(Paragraph("Executive Insights", section_style))
        for ins in insights:
            story.append(Paragraph(f"• {ins}", body_style))

        # Visual charts
        story.append(Spacer(1, 6))
        story.append(_make_sentiment_pie(sentiment_info["distribution"]))
        story.append(_make_platform_bar(platforms))

        # Platform Breakdown Table
        story.append(Paragraph("Platform Performance Summary", section_style))
        p_rows = [["Platform", "Mentions", "Positive %", "Neutral %", "Negative %", "Engagement", "Eng. Rate"]]
        for p in platforms:
            p_rows.append([
                p["platform"],
                str(p["mentions"]),
                f"{p['positive_pct']:.1f}%",
                f"{p['neutral_pct']:.1f}%",
                f"{p['negative_pct']:.1f}%",
                f"{p['engagement']:,}",
                f"{p['engagement_rate']:.2f}%",
            ])
        p_table = Table(p_rows, colWidths=[1.3 * inch, 0.9 * inch, 0.95 * inch, 0.95 * inch, 0.95 * inch, 1.15 * inch, 0.95 * inch])
        p_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), ROSE_PRIMARY),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ROSE_TINT]),
            ("GRID", (0, 0), (-1, -1), 0.4, BORDER_SOFT),
            ("ALIGN", (1, 0), (-1, -1), "CENTER"),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]))
        story.append(p_table)

        # Competitor table if applicable
        if report_type == "competitor" and competitors:
            story.append(Paragraph("Competitor Benchmark", section_style))
            c_rows = [["Brand", "Mentions", "Positive %", "Negative %", "Engagement", "Eng. Rate"]]
            for c in competitors:
                c_rows.append([c.name, str(c.total_mentions), f"{c.positive_pct:.1f}%", f"{c.negative_pct:.1f}%", f"{c.total_engagement:,}", f"{c.avg_engagement_rate:.2f}%"])
            c_table = Table(c_rows, colWidths=[1.9 * inch, 0.9 * inch, 1.0 * inch, 1.0 * inch, 1.2 * inch, 1.15 * inch])
            c_table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), TEXT_DARK),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ROSE_TINT]),
                ("GRID", (0, 0), (-1, -1), 0.4, BORDER_SOFT),
                ("ALIGN", (1, 0), (-1, -1), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]))
            story.append(c_table)

        # Recent highlighted mentions
        story.append(Paragraph("Sample Recent Mentions", section_style))
        for m in mentions[:6]:
            sa = m.sentiment_analysis
            label = sa.sentiment if sa else "Neutral"
            pol = f"{sa.polarity:+.2f}" if sa else "0.00"
            story.append(
                Paragraph(
                    f"<b>{m.username}</b> ({m.platform} · {label} {pol}): {m.text[:180]}",
                    body_style,
                )
            )

        story.append(Spacer(1, 14))
        story.append(
            Paragraph(
                "Generated by SocRep Social Media Reputation Monitoring Platform. "
                "Sentiment powered by Python TextBlob (baseline lexicon classifier — may misinterpret sarcasm or slang).",
                ParagraphStyle("Foot", parent=styles["Normal"], fontSize=7.8, textColor=TEXT_MUTED),
            )
        )
        doc.build(story)

    size = file_path.stat().st_size if file_path.exists() else 0
    return {
        "file_path": str(file_path),
        "file_size": size,
        "summary": {
            "total_mentions": summary["kpis"]["total_mentions"]["value"],
            "positive_pct": summary["kpis"]["positive_sentiment"]["value"],
            "negative_pct": summary["kpis"]["negative_sentiment"]["value"],
            "engagement_rate": summary["kpis"]["engagement_rate"]["value"],
            "insights": insights,
            "is_demo_present": summary["is_demo_present"],
        },
    }
