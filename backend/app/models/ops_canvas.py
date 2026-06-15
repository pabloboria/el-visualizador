import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class OpsCanvas(Base):
    __tablename__ = "ops_canvas"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    diagnostic_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("diagnostics.id"), unique=True)
    captacion_steps: Mapped[list | None] = mapped_column(JSONB)
    entrega_steps: Mapped[list | None] = mapped_column(JSONB)
    soporte_steps: Mapped[list | None] = mapped_column(JSONB)
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    diagnostic: Mapped["Diagnostic"] = relationship("Diagnostic", back_populates="ops_canvas")  # noqa: F821
