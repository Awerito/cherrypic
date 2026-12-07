import pytest

from app.core import versions
from app.core.database import db

TOURNAMENT = {
    "name": "Torneo de tenis de mesa",
    "event_date": "2026-12-12",
    "place": "Gimnasio Municipal",
}
# an id with the right shape that belongs to nothing
MISSING = "0123456789abcdef01234567"


async def announced(admin) -> dict | None:
    return (await admin.get("/announcement")).json()


@pytest.mark.parametrize("method", ["GET", "PUT", "DELETE"])
async def test_the_announcement_is_for_the_admin_only(visitor, method):
    assert (await visitor.request(method, "/announcement")).status_code == 401


async def test_no_event_is_announced_until_the_admin_announces_one(admin):
    answer = await admin.get("/announcement")

    assert answer.status_code == 200
    assert answer.json() is None


async def test_an_event_is_announced_with_its_day_and_its_place(admin):
    answer = await admin.put("/announcement", json=TOURNAMENT)

    assert answer.status_code == 200
    assert answer.json() == TOURNAMENT
    assert await announced(admin) == TOURNAMENT
    stored = await db.announcements.find_one()
    assert stored["schema_version"] == versions.ANNOUNCEMENTS


async def test_an_event_can_be_announced_by_its_name_alone(admin):
    answer = await admin.put("/announcement", json={"name": "  Torneo  "})

    # trimmed, and with no day and no place
    assert answer.json() == {"name": "Torneo", "event_date": None, "place": ""}


async def test_only_one_event_is_announced_at_a_time(admin):
    await admin.put("/announcement", json=TOURNAMENT)

    await admin.put("/announcement", json={"name": "Corrida nocturna"})

    # the new one took the place of the other, day and place included
    assert await announced(admin) == {
        "name": "Corrida nocturna",
        "event_date": None,
        "place": "",
    }
    assert await db.announcements.count_documents({}) == 1


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"name": "   "},
        {"name": "x" * 201},
        {"name": "Torneo", "place": "x" * 201},
        # not a day of the calendar
        {"name": "Torneo", "event_date": "2026-02-30"},
    ],
)
async def test_an_announcement_needs_a_name_and_sound_details(admin, body):
    await admin.put("/announcement", json=TOURNAMENT)

    assert (await admin.put("/announcement", json=body)).status_code == 422
    # and what was announced stays
    assert await announced(admin) == TOURNAMENT


async def test_an_announcement_can_be_taken_down(admin):
    await admin.put("/announcement", json=TOURNAMENT)

    removed = await admin.delete("/announcement")

    assert removed.status_code == 204
    assert await announced(admin) is None
    # with none left, there is nothing to take down
    assert (await admin.delete("/announcement")).status_code == 404


async def test_a_link_created_as_the_announced_event_ends_the_announcement(
    admin, summer, create_share
):
    await admin.put("/announcement", json=TOURNAMENT)

    share = await create_share(
        summer["id"], title=TOURNAMENT["name"], ends_announcement=True
    )

    assert await announced(admin) is None
    # that it ended the announcement is not something the link keeps
    assert "ends_announcement" not in share
    assert "ends_announcement" not in await db.shares.find_one()


async def test_a_link_changed_into_the_announced_event_ends_the_announcement(
    admin, summer, create_share
):
    share = await create_share(summer["id"])
    await admin.put("/announcement", json=TOURNAMENT)

    await admin.put(f"/shares/{share['id']}", json={"ends_announcement": True})

    assert await announced(admin) is None


async def test_any_other_link_leaves_the_announcement_up(admin, summer, create_share):
    await admin.put("/announcement", json=TOURNAMENT)

    share = await create_share(summer["id"], on_home=True, on_top=True)
    await admin.put(f"/shares/{share['id']}", json={"title": "Final sub 15"})

    assert await announced(admin) == TOURNAMENT


async def test_a_link_that_is_refused_leaves_the_announcement_up(
    admin, summer, create_share
):
    share = await create_share(summer["id"])
    await admin.put("/announcement", json=TOURNAMENT)
    # refused: none of its photos exists
    asked = {"photo_ids": [MISSING], "ends_announcement": True}

    created = await admin.post(f"/folders/{summer['id']}/shares", json=asked)
    changed = await admin.put(f"/shares/{share['id']}", json=asked)

    assert (created.status_code, changed.status_code) == (422, 422)
    assert await announced(admin) == TOURNAMENT
