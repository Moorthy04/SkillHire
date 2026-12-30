"""Turns an offer into letter text and a PDF."""

import io
import re
from decimal import Decimal

from django.core.files.base import ContentFile
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer
from xml.sax.saxutils import escape

PLACEHOLDER = re.compile(r"{{\s*(\w+)\s*}}")


def format_money(amount, currency="INR"):
    amount = Decimal(amount).quantize(Decimal("1"))
    if currency != "INR":
        return f"{currency} {amount:,}"
    digits = str(abs(int(amount)))
    head, tail = digits[:-3], digits[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return f"INR {','.join(groups + [tail]) if groups else tail}"


def context_for(offer):
    application = offer.application
    return {
        "candidate_name": application.candidate.full_name,
        "job_title": application.job.title,
        "company_name": application.job.company.name,
        "ctc": format_money(offer.ctc, offer.currency),
        "location": offer.location or application.job.location or "our office",
        "joining_date": f"{offer.joining_date:%d %B %Y}",
        "respond_by": f"{offer.respond_by:%d %B %Y}",
        "signatory_name": offer.signatory_name,
        "signatory_title": offer.signatory_title,
    }


def render_body(template_text, offer):
    values = context_for(offer)
    return PLACEHOLDER.sub(lambda m: values.get(m.group(1), m.group(0)), template_text)


def build_pdf(offer):
    company = offer.application.job.company
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, leftMargin=24 * mm, rightMargin=24 * mm, topMargin=22 * mm,
                            bottomMargin=22 * mm, title=f"Offer letter — {offer.application.candidate.full_name}",
                            author=company.name)
    ink, muted, accent = colors.HexColor("#1d1d1f"), colors.HexColor("#6e6e73"), colors.HexColor("#0071e3")
    brand = ParagraphStyle("brand", fontName="Helvetica-Bold", fontSize=18, leading=22, textColor=ink)
    meta = ParagraphStyle("meta", fontName="Helvetica", fontSize=9, leading=13, textColor=muted)
    heading = ParagraphStyle("heading", fontName="Helvetica-Bold", fontSize=13, leading=18, textColor=accent,
                             spaceBefore=6, spaceAfter=10)
    body = ParagraphStyle("body", fontName="Helvetica", fontSize=10.5, leading=16, textColor=ink, alignment=TA_LEFT,
                          spaceAfter=9)

    address = " · ".join(filter(None, [company.city, company.state, company.country, company.website]))
    story = [
        Paragraph(escape(company.name), brand),
        Paragraph(escape(address), meta),
        Spacer(1, 6 * mm),
        HRFlowable(width="100%", thickness=0.6, color=colors.HexColor("#d2d2d7")),
        Spacer(1, 6 * mm),
        Paragraph(f"{timezone.localdate():%d %B %Y}", meta),
        Paragraph(f"Reference: OFFER-{offer.application.job_id:04d}-{offer.application_id:05d}", meta),
        Spacer(1, 4 * mm),
        Paragraph("Offer of Employment", heading),
    ]
    for block in offer.body.split("\n\n"):
        story.append(Paragraph(escape(block).replace("\n", "<br/>"), body))
    story += [Spacer(1, 8 * mm), Paragraph("Issued through SkillHire.", meta)]
    doc.build(story)
    name = f"offer-{offer.application_id}.pdf"
    offer.pdf.save(name, ContentFile(buffer.getvalue()), save=False)
