from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.database.session import get_db
from app.models.models import Brand, User
from app.schemas.schemas import TokenResponse, UserLogin, UserOut, UserRegister
from app.services.demo_data import _seed_social_accounts, seed_workspace_for_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _initials(name: str) -> str:
    parts = [p for p in name.strip().split() if p]
    if not parts:
        return "SR"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower().strip(),
        hashed_password=hash_password(payload.password),
        company=(payload.company or "SocRep Workspace").strip(),
        role=(payload.role or "Brand Manager").strip(),
        avatar_initials=_initials(payload.full_name),
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    if payload.seed_demo_data:
        seed_workspace_for_user(db, user, write_csv=False)
    else:
        default_brand = Brand(
            owner_id=user.id,
            name=f"{user.company or 'My'} Brand",
            handle="",
            industry="General",
            is_demo=False,
        )
        db.add(default_brand)
        db.flush()
        _seed_social_accounts(db, default_brand)
        db.commit()

    token = create_access_token(user.id, extra_claims={"email": user.email})
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This user account is deactivated.",
        )

    token = create_access_token(user.id, extra_claims={"email": user.email})
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)
