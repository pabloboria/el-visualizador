"""add branding fields to companies

Revision ID: 004
Revises: 003
Create Date: 2026-05-14
"""
from alembic import op
import sqlalchemy as sa

revision = "004"
down_revision = "003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("companies", sa.Column("logo_url", sa.String(500), nullable=True))
    op.add_column("companies", sa.Column("primary_color", sa.String(7), nullable=True))
    op.add_column("companies", sa.Column("accent_color", sa.String(7), nullable=True))


def downgrade() -> None:
    op.drop_column("companies", "accent_color")
    op.drop_column("companies", "primary_color")
    op.drop_column("companies", "logo_url")
