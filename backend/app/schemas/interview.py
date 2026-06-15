import uuid
from datetime import date, datetime

from pydantic import BaseModel


class InterviewBase(BaseModel):
    interviewee_name: str
    interviewee_role: str | None = None
    interviewee_department: str | None = None
    interview_type: str | None = None
    interview_date: date | None = None
    duration_minutes: int | None = None
    pain_points: list | None = None
    workflow_observations: str | None = None
    opportunities_detected: list | None = None
    key_quotes: list | None = None
    data_credibility: str | None = None
    follow_up_needed: bool = False
    follow_up_notes: str | None = None
    raw_notes: str | None = None


class InterviewCreate(InterviewBase):
    diagnostic_id: uuid.UUID


class InterviewUpdate(InterviewBase):
    interviewee_name: str | None = None


class InterviewOut(InterviewBase):
    id: uuid.UUID
    diagnostic_id: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}
