from fastapi import APIRouter
from fastapi import Depends

from app.models.user import User

from app.utils.rbac import require_roles

from app.core.roles import SUPER_ADMIN
from app.core.roles import ORG_ADMIN

router = APIRouter(
    prefix="/api/v1/admin",
    tags=["Admin"]
)


@router.get("/dashboard")
def admin_dashboard(
    current_user: User = Depends(
        require_roles(
            [
                SUPER_ADMIN,
                ORG_ADMIN
            ]
        )
    )
):

    return {
        "message": "Welcome Admin Dashboard",
        "user": current_user.username,
        "role": current_user.role
    }
