from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.core.deps import get_current_user, resolve_user_brand
from app.database.session import get_db
from app.models.models import Brand, Report, User
from app.schemas.schemas import ReportGenerateRequest, ReportOut
from app.services.report_generator import generate_report_file

router = APIRouter(prefix="/reports", tags=["Reports & Exports"])


@router.get("", response_model=List[ReportOut])
def list_reports(
    brand_id: Optional[int] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    reports = db.query(Report).filter(Report.brand_id == brand.id).order_by(Report.created_at.desc()).all()
    return [ReportOut.model_validate(r) for r in reports]


@router.post("/generate", response_model=ReportOut, status_code=status.HTTP_201_CREATED)
def generate_report(
    payload: ReportGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, payload.brand_id)
    now = datetime.now(timezone.utc)
    default_days = {"daily": 1, "weekly": 7, "monthly": 30}.get(payload.report_type, payload.days)
    date_to = payload.date_to or now
    date_from = payload.date_from or (date_to - timedelta(days=default_days))
    if date_to.tzinfo is None:
        date_to = date_to.replace(tzinfo=timezone.utc)
    if date_from.tzinfo is None:
        date_from = date_from.replace(tzinfo=timezone.utc)

    title = payload.title or f"{payload.report_type.title()} Reputation Report ({brand.name})"
    result = generate_report_file(
        db=db,
        brand=brand,
        title=title,
        report_type=payload.report_type,
        fmt=payload.format,
        date_from=date_from,
        date_to=date_to,
    )

    report = Report(
        brand_id=brand.id,
        title=title,
        report_type=payload.report_type,
        format=payload.format,
        date_from=date_from,
        date_to=date_to,
        file_path=result["file_path"],
        file_size=result["file_size"],
        summary=result["summary"],
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return ReportOut.model_validate(report)


@router.get("/{report_id}/download")
def download_report(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = (
        db.query(Report)
        .join(Brand, Report.brand_id == Brand.id)
        .filter(Report.id == report_id, Brand.owner_id == current_user.id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")

    path = Path(report.file_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Generated report file is no longer on disk.")

    media_type = "application/pdf" if report.format == "pdf" else "text/csv"
    return FileResponse(
        path=str(path),
        media_type=media_type,
        filename=path.name,
    )


@router.delete("/{report_id}")
def delete_report(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = (
        db.query(Report)
        .join(Brand, Report.brand_id == Brand.id)
        .filter(Report.id == report_id, Brand.owner_id == current_user.id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")

    path = Path(report.file_path)
    if path.exists():
        try:
            path.unlink()
        except OSError:
            pass
    db.delete(report)
    db.commit()
    return {"deleted": True, "id": report_id}
