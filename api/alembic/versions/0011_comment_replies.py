"""Comment replies: self parent on comments."""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "comment",
        sa.Column("parent_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_comment_parent_id_comment",
        "comment",
        "comment",
        ["parent_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index("ix_comment_post_parent", "comment", ["post_id", "parent_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_comment_post_parent", table_name="comment")
    op.drop_constraint("fk_comment_parent_id_comment", "comment", type_="foreignkey")
    op.drop_column("comment", "parent_id")
