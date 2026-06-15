"""add ai_insights cache to diagnostics

Revision ID: 002
Revises: 001
Create Date: 2026-04-29
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "002"
down_revision = "001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "diagnostics",
        sa.Column("ai_insights", postgresql.JSONB, nullable=True),
    )
    op.add_column(
        "diagnostics",
        sa.Column("insights_generated_at", sa.DateTime, nullable=True),
    )


def downgrade() -> None:
    op.drop_column("diagnostics", "insights_generated_at")
    op.drop_column("diagnostics", "ai_insights")
