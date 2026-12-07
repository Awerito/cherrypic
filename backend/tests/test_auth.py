from app.core import config


async def test_a_visitor_has_no_session(visitor):
    assert (await visitor.get("/me")).status_code == 401


async def test_a_wrong_password_starts_no_session(visitor):
    login = await visitor.post("/login", json={"password": "not-the-password"})

    assert login.status_code == 401
    assert (await visitor.get("/me")).status_code == 401


async def test_the_right_password_starts_a_session(visitor):
    login = await visitor.post("/login", json={"password": config.ADMIN_PASSWORD})

    assert login.status_code == 204
    assert (await visitor.get("/me")).status_code == 204


async def test_the_session_cookie_is_kept_from_scripts_and_plain_http(visitor):
    login = await visitor.post("/login", json={"password": config.ADMIN_PASSWORD})

    cookie = login.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "secure" in cookie


async def test_logging_out_ends_the_session(admin):
    logout = await admin.post("/logout")

    assert logout.status_code == 204
    assert (await admin.get("/me")).status_code == 401
