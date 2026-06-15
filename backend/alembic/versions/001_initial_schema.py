"""initial schema

Revision ID: 001
Revises:
Create Date: 2026-02-19
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute('CREATE EXTENSION IF NOT EXISTS "pgcrypto"')

    op.create_table(
        "companies",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("sector", sa.String(100)),
        sa.Column("employees_count", sa.Integer),
        sa.Column("annual_revenue", sa.Numeric(12, 2)),
        sa.Column("location", sa.String(255)),
        sa.Column("website", sa.String(255)),
        sa.Column("contact_name", sa.String(255)),
        sa.Column("contact_role", sa.String(100)),
        sa.Column("contact_email", sa.String(255)),
        sa.Column("contact_phone", sa.String(50)),
        sa.Column("notes", sa.Text),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("role", sa.String(20), nullable=False),
        sa.Column("company_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("companies.id"), nullable=True),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("full_name", sa.String(255)),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "diagnostics",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("company_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("companies.id")),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("status", sa.String(50), server_default="draft"),
        sa.Column("executive_summary", sa.Text),
        sa.Column("total_inefficiency_cost", sa.Numeric(12, 2)),
        sa.Column("total_savings_potential", sa.Numeric(12, 2)),
        sa.Column("total_revenue_leakage", sa.Numeric(12, 2)),
        sa.Column("opening_hook", sa.Text),
        sa.Column("mandate_description", sa.Text),
        sa.Column("presentation_steps", postgresql.JSONB),
        sa.Column("start_date", sa.Date),
        sa.Column("end_date", sa.Date),
        sa.Column("created_by", postgresql.UUID(as_uuid=True)),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "interviews",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("diagnostic_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("diagnostics.id")),
        sa.Column("interviewee_name", sa.String(255), nullable=False),
        sa.Column("interviewee_role", sa.String(100)),
        sa.Column("interviewee_department", sa.String(100)),
        sa.Column("interview_type", sa.String(50)),
        sa.Column("interview_date", sa.Date),
        sa.Column("duration_minutes", sa.Integer),
        sa.Column("pain_points", postgresql.JSONB),
        sa.Column("workflow_observations", sa.Text),
        sa.Column("opportunities_detected", postgresql.JSONB),
        sa.Column("key_quotes", postgresql.JSONB),
        sa.Column("data_credibility", sa.String(10)),
        sa.Column("follow_up_needed", sa.Boolean, server_default="false"),
        sa.Column("follow_up_notes", sa.Text),
        sa.Column("raw_notes", sa.Text),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "processes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("diagnostic_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("diagnostics.id")),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("description", sa.Text),
        sa.Column("engine", sa.String(50)),
        sa.Column("layer", sa.String(50)),
        sa.Column("process_type", sa.String(50)),
        sa.Column("frequency", sa.String(50)),
        sa.Column("volume_per_period", sa.Integer),
        sa.Column("total_hours_week", sa.Numeric(6, 2)),
        sa.Column("people_involved", sa.Integer),
        sa.Column("error_rate_monthly", sa.Numeric(5, 2)),
        sa.Column("avg_error_cost", sa.Numeric(10, 2)),
        sa.Column("avg_cycle_time_hours", sa.Numeric(8, 2)),
        sa.Column("target_hours_week", sa.Numeric(6, 2)),
        sa.Column("target_error_rate_monthly", sa.Numeric(5, 2)),
        sa.Column("target_cycle_time_hours", sa.Numeric(8, 2)),
        sa.Column("target_people_involved", sa.Integer),
        sa.Column("target_process_type", sa.String(50)),
        sa.Column("annual_cost_hours", sa.Numeric(12, 2)),
        sa.Column("annual_cost_errors", sa.Numeric(12, 2)),
        sa.Column("annual_cost_opportunity", sa.Numeric(12, 2)),
        sa.Column("total_annual_cost", sa.Numeric(12, 2)),
        sa.Column("customer_wait_days", sa.Numeric(6, 2)),
        sa.Column("customer_impact_description", sa.Text),
        sa.Column("customer_abandonment_rate", sa.Numeric(5, 2)),
        sa.Column("customer_cost_per_abandonment", sa.Numeric(10, 2)),
        sa.Column("growth_bottleneck_at_percent", sa.Numeric(5, 2)),
        sa.Column("growth_extra_cost_description", sa.Text),
        sa.Column("position_x", sa.Numeric(8, 2), server_default="0"),
        sa.Column("position_y", sa.Numeric(8, 2), server_default="0"),
        sa.Column("is_priority", sa.Boolean, server_default="false"),
        sa.Column("priority_order", sa.Integer),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "process_steps",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("process_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("processes.id")),
        sa.Column("step_order", sa.Integer, nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("description", sa.Text),
        sa.Column("is_manual", sa.Boolean, server_default="true"),
        sa.Column("is_decision_point", sa.Boolean, server_default="false"),
        sa.Column("is_bottleneck", sa.Boolean, server_default="false"),
        sa.Column("is_error_prone", sa.Boolean, server_default="false"),
        sa.Column("is_single_point_of_failure", sa.Boolean, server_default="false"),
        sa.Column("avg_duration_minutes", sa.Numeric(8, 2)),
        sa.Column("wait_time_minutes", sa.Numeric(8, 2)),
        sa.Column("input_data", postgresql.JSONB),
        sa.Column("output_data", postgresql.JSONB),
        sa.Column("to_be_is_manual", sa.Boolean),
        sa.Column("to_be_is_automated", sa.Boolean, server_default="false"),
        sa.Column("to_be_is_eliminated", sa.Boolean, server_default="false"),
        sa.Column("to_be_duration_minutes", sa.Numeric(8, 2)),
        sa.Column("to_be_description", sa.Text),
        sa.Column("position_x", sa.Numeric(8, 2), server_default="0"),
        sa.Column("position_y", sa.Numeric(8, 2), server_default="0"),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "applications",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("diagnostic_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("diagnostics.id")),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("category", sa.String(100)),
        sa.Column("is_core", sa.Boolean, server_default="false"),
        sa.Column("has_api", sa.Boolean),
        sa.Column("monthly_cost", sa.Numeric(10, 2)),
        sa.Column("notes", sa.Text),
        sa.Column("icon_url", sa.String(500)),
        sa.Column("color", sa.String(7)),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "step_applications",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("step_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("process_steps.id")),
        sa.Column("application_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("applications.id")),
        sa.Column("usage_type", sa.String(50)),
        sa.Column("data_entered", postgresql.JSONB),
        sa.Column("duplicate_percentage", sa.Numeric(5, 2)),
        sa.Column("notes", sa.Text),
    )

    op.create_table(
        "step_persons",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("step_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("process_steps.id")),
        sa.Column("person_role", sa.String(100)),
        sa.Column("person_name", sa.String(255)),
        sa.Column("hourly_cost", sa.Numeric(8, 2)),
        sa.Column("hours_week_on_step", sa.Numeric(6, 2)),
        sa.Column("is_only_person", sa.Boolean, server_default="false"),
        sa.Column("notes", sa.Text),
    )

    op.create_table(
        "data_flows",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("process_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("processes.id")),
        sa.Column("from_step_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("process_steps.id"), nullable=True),
        sa.Column("to_step_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("process_steps.id"), nullable=True),
        sa.Column("data_name", sa.String(255)),
        sa.Column("is_manual_transfer", sa.Boolean, server_default="true"),
        sa.Column("is_duplicate_entry", sa.Boolean, server_default="false"),
        sa.Column("transfer_method", sa.String(100)),
        sa.Column("latency_hours", sa.Numeric(8, 2)),
        sa.Column("error_risk", sa.String(20)),
        sa.Column("notes", sa.Text),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "process_overlaps",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("diagnostic_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("diagnostics.id")),
        sa.Column("process_a_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("processes.id")),
        sa.Column("process_b_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("processes.id")),
        sa.Column("step_a_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("process_steps.id"), nullable=True),
        sa.Column("step_b_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("process_steps.id"), nullable=True),
        sa.Column("overlap_type", sa.String(50)),
        sa.Column("description", sa.Text),
        sa.Column("combined_hours_week", sa.Numeric(6, 2)),
        sa.Column("combined_annual_cost", sa.Numeric(12, 2)),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "revenue_leakages",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("diagnostic_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("diagnostics.id")),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("category", sa.String(100)),
        sa.Column("description", sa.Text),
        sa.Column("monthly_amount", sa.Numeric(12, 2)),
        sa.Column("annual_amount", sa.Numeric(12, 2)),
        sa.Column("evidence", sa.Text),
        sa.Column("is_recoverable", sa.Boolean, server_default="true"),
        sa.Column("recovery_percentage", sa.Numeric(5, 2)),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "opportunities",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("diagnostic_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("diagnostics.id")),
        sa.Column("process_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("processes.id"), nullable=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("description", sa.Text),
        sa.Column("opportunity_type", sa.String(50)),
        sa.Column("engine", sa.String(50)),
        sa.Column("layer", sa.String(50)),
        sa.Column("impact_score", sa.Integer),
        sa.Column("effort_score", sa.Integer),
        sa.Column("estimated_weeks", sa.Integer),
        sa.Column("status", sa.String(50), server_default="identified"),
        sa.Column("priority_order", sa.Integer),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "roi_calculations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("opportunity_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("opportunities.id"), unique=True),
        sa.Column("hours_saved_week", sa.Numeric(6, 2)),
        sa.Column("hourly_cost_profile", sa.Numeric(8, 2)),
        sa.Column("annual_hours_saving", sa.Numeric(12, 2)),
        sa.Column("annual_cost_saving", sa.Numeric(12, 2)),
        sa.Column("errors_reduced_monthly", sa.Numeric(6, 2)),
        sa.Column("avg_error_cost", sa.Numeric(10, 2)),
        sa.Column("annual_error_saving", sa.Numeric(12, 2)),
        sa.Column("opportunities_recovered_monthly", sa.Numeric(6, 2)),
        sa.Column("avg_opportunity_value", sa.Numeric(10, 2)),
        sa.Column("annual_opportunity_value", sa.Numeric(12, 2)),
        sa.Column("productive_hours_freed_week", sa.Numeric(6, 2)),
        sa.Column("value_per_freed_hour", sa.Numeric(10, 2)),
        sa.Column("annual_revenue_uplift", sa.Numeric(12, 2)),
        sa.Column("annual_leakage_recovered", sa.Numeric(12, 2)),
        sa.Column("total_annual_savings", sa.Numeric(12, 2)),
        sa.Column("total_annual_value", sa.Numeric(12, 2)),
        sa.Column("investment_amount", sa.Numeric(12, 2)),
        sa.Column("monthly_operational_cost", sa.Numeric(10, 2)),
        sa.Column("payback_months", sa.Numeric(6, 2)),
        sa.Column("roi_year1_percent", sa.Numeric(8, 2)),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime, server_default=sa.func.now()),
    )

    op.create_table(
        "ops_canvas",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("diagnostic_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("diagnostics.id"), unique=True),
        sa.Column("captacion_steps", postgresql.JSONB),
        sa.Column("entrega_steps", postgresql.JSONB),
        sa.Column("soporte_steps", postgresql.JSONB),
        sa.Column("notes", sa.Text),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime, server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("ops_canvas")
    op.drop_table("roi_calculations")
    op.drop_table("opportunities")
    op.drop_table("revenue_leakages")
    op.drop_table("process_overlaps")
    op.drop_table("data_flows")
    op.drop_table("step_persons")
    op.drop_table("step_applications")
    op.drop_table("applications")
    op.drop_table("process_steps")
    op.drop_table("processes")
    op.drop_table("interviews")
    op.drop_table("diagnostics")
    op.drop_table("users")
    op.drop_table("companies")
