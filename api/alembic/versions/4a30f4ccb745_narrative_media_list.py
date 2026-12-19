"""narrative media list

Revision ID: 4a30f4ccb745
Revises: 0009
Create Date: 2026-12-19 04:49:19.505481

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '4a30f4ccb745'
down_revision: Union[str, Sequence[str], None] = '0009'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("narrative", sa.Column("media", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")))
    op.execute(
        """
        UPDATE narrative
        SET media = jsonb_build_array(jsonb_build_object('url', media_url, 'kind', COALESCE(media_kind, 'audio')))
        WHERE media_url IS NOT NULL AND (media IS NULL OR media = '[]'::jsonb)
        """
    )


def downgrade() -> None:
    op.drop_column("narrative", "media")
