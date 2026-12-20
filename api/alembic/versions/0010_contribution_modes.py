"""Contribution modes: fund/regular/ad-hoc options, expenses, transfer tracking."""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0010"
down_revision = "4a30f4ccb745"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "contribution_event",
        sa.Column("beneficiary_person_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.add_column("contribution_event", sa.Column("amount_per_person", sa.Integer(), nullable=True))
    op.add_column("contribution_event", sa.Column("min_amount", sa.Integer(), nullable=True))
    op.add_column(
        "contribution_event", sa.Column("period_kind", sa.String(length=12), nullable=True)
    )
    op.add_column("contribution_event", sa.Column("period_start", sa.Date(), nullable=True))
    op.add_column("contribution_event", sa.Column("period_end", sa.Date(), nullable=True))
    op.add_column(
        "contribution_event", sa.Column("honor_title", sa.String(length=80), nullable=True)
    )
    op.add_column(
        "contribution_event", sa.Column("honor_icon", sa.String(length=16), nullable=True)
    )
    op.add_column(
        "contribution_event",
        sa.Column("honor_count", sa.Integer(), nullable=False, server_default="3"),
    )
    op.add_column(
        "contribution_event",
        sa.Column("transfer_status", sa.String(length=16), nullable=False, server_default="none"),
    )
    op.add_column("contribution_event", sa.Column("transfer_amount", sa.Integer(), nullable=True))
    op.add_column("contribution_event", sa.Column("transfer_note", sa.Text(), nullable=True))
    op.add_column(
        "contribution_event", sa.Column("transfer_proof_url", sa.String(length=500), nullable=True)
    )
    op.add_column(
        "contribution_event", sa.Column("transferred_at", sa.DateTime(timezone=True), nullable=True)
    )

    op.create_table(
        "fund_expense",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("family_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("event_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("reason", sa.String(length=300), nullable=False),
        sa.Column("spent_at", sa.Date(), nullable=False),
        sa.Column("recorded_by", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["event_id"], ["contribution_event.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["family_id"], ["family.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["recorded_by"], ["app_user.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_fund_expense_event", "fund_expense", ["family_id", "event_id"], unique=False
    )
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
                ALTER TABLE fund_expense ENABLE ROW LEVEL SECURITY;
                ALTER TABLE fund_expense FORCE ROW LEVEL SECURITY;
                DROP POLICY IF EXISTS tenant_isolation ON fund_expense;
                CREATE POLICY tenant_isolation ON fund_expense
                    USING (family_id = NULLIF(current_setting('app.current_family_id', true), '')::uuid)
                    WITH CHECK (family_id = NULLIF(current_setting('app.current_family_id', true), '')::uuid);
            END IF;
        END
        $$;
        """
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS tenant_isolation ON fund_expense")
    op.drop_index("ix_fund_expense_event", table_name="fund_expense")
    op.drop_table("fund_expense")
    for col in [
        "transferred_at",
        "transfer_proof_url",
        "transfer_note",
        "transfer_amount",
        "transfer_status",
        "honor_count",
        "honor_icon",
        "honor_title",
        "period_end",
        "period_start",
        "period_kind",
        "min_amount",
        "amount_per_person",
        "beneficiary_person_id",
    ]:
        op.drop_column("contribution_event", col)
