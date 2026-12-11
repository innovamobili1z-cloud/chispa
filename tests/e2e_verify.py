import json
import os
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:4173"
SCREENSHOT_DIR = (
    r"C:\Users\programador1\.gemini\antigravity\brain"
    r"\74f2d53b-0380-4a2a-86a1-9697c6513ce9\scratch\screenshots"
)
REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

EXPECTED_ASSETS = {
    "/assets/chispa-mascot.png",
    "/assets/gate-hero.png",
    "/assets/install-guide.png",
    "/assets/game-bottle.png",
    "/assets/game-cards.png",
    "/assets/game-impostor.png",
    "/assets/game-confessions.png",
    "/assets/role-impostor.png",
    "/assets/role-crew.png",
}


def log(msg: str) -> None:
    print(f"[E2E] {msg}", flush=True)


def wait_for_server(url: str, timeout: float = 30.0) -> None:
    deadline = time.time() + timeout
    last_err = None
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"{url}/api/health", timeout=2) as resp:
                if resp.status == 200:
                    return
        except Exception as exc:  # noqa: BLE001
            last_err = exc
        time.sleep(0.35)
    raise RuntimeError(f"Preview server did not become ready at {url}: {last_err}")


def kill_process_tree(proc: subprocess.Popen) -> None:
    if proc.poll() is not None:
        return
    if os.name == "nt":
        subprocess.run(
            ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
    else:
        proc.terminate()
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()


def attach_hygiene_listeners(page, name: str, errors: dict) -> None:
    def on_console(msg):
        if msg.type == "error":
            errors["console"].append(f"[{name}] console.error: {msg.text}")

    def on_pageerror(err):
        errors["pageerror"].append(f"[{name}] pageerror: {err}")

    def on_response(resp):
        if resp.status >= 400:
            errors["http"].append(
                f"[{name}] HTTP {resp.status} {resp.request.method} {resp.url}"
            )

    page.on("console", on_console)
    page.on("pageerror", on_pageerror)
    page.on("response", on_response)


def assert_no_overflow(page, label: str) -> None:
    dims = page.evaluate(
        """() => {
            const iw = window.innerWidth;
            const sw = document.documentElement.scrollWidth;
            const heart = document.querySelector('button[aria-label="Reaccionar ❤️"]');
            const heartRight = heart ? heart.getBoundingClientRect().right : 0;
            const dock = document.querySelector('[data-testid="reactions-dock"]');
            const dockRect = dock ? dock.getBoundingClientRect() : null;
            return { sw, iw, heartRight, dockRight: dockRect ? dockRect.right : 0 };
        }"""
    )
    if dims["sw"] > dims["iw"]:
        raise AssertionError(
            f"Horizontal overflow on {label}: scrollWidth={dims['sw']} > innerWidth={dims['iw']}"
        )
    if dims["heartRight"] > dims["iw"] or (
        dims["dockRight"] > 0 and dims["heartRight"] > dims["dockRight"] + 1
    ):
        raise AssertionError(
            f"Reaction heart overflowed on {label}: heartRight={dims['heartRight']}, dockRight={dims['dockRight']}, iw={dims['iw']}"
        )


def assert_unobstructed(locator, label: str) -> None:
    locator.wait_for(state="visible", timeout=10000)
    locator.scroll_into_view_if_needed()
    hit = locator.evaluate(
        """(el) => {
            const r = el.getBoundingClientRect();
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;
            const topEl = document.elementFromPoint(cx, cy);
            const ok = Boolean(topEl && (el === topEl || el.contains(topEl) || topEl.contains(el)));
            return {
                ok,
                rect: { left: r.left, top: r.top, width: r.width, height: r.height },
                topTag: topEl ? topEl.tagName : null,
                topClass: topEl ? topEl.className : null,
            };
        }"""
    )
    if not hit["ok"]:
        raise AssertionError(
            f"Element obstructed on {label}! Center hit {hit['topTag']} ({hit['topClass']}) instead of target ({hit['rect']})"
        )


def assert_boxes_dont_overlap(loc_a, loc_b, label: str) -> None:
    ba = loc_a.bounding_box()
    bb = loc_b.bounding_box()
    if not ba or not bb:
        raise AssertionError(f"Missing bounding box for {label}")
    overlap_x = max(0, min(ba["x"] + ba["width"], bb["x"] + bb["width"]) - max(ba["x"], bb["x"]))
    overlap_y = max(0, min(ba["y"] + ba["height"], bb["y"] + bb["height"]) - max(ba["y"], bb["y"]))
    if overlap_x > 1 and overlap_y > 1:
        raise AssertionError(f"Bounding boxes overlap on {label}: {ba} vs {bb}")


def assert_images_loaded(page, label: str, seen_assets: set) -> None:
    imgs = page.evaluate(
        """() => Array.from(document.querySelectorAll('img')).map(img => {
            const rect = img.getBoundingClientRect();
            const style = window.getComputedStyle(img);
            return {
                src: img.getAttribute('src') || '',
                complete: img.complete,
                naturalWidth: img.naturalWidth,
                visible: style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0
            };
        })"""
    )
    for img in imgs:
        if img["src"].startswith("/assets/"):
            if not img["complete"] or img["naturalWidth"] <= 0:
                raise AssertionError(
                    f"Broken asset image on {label}: {img['src']}"
                )
            seen_assets.add(img["src"])
        elif img["visible"] and (not img["complete"] or img["naturalWidth"] <= 0):
            raise AssertionError(f"Broken visible image on {label}: {img['src']}")


def save_screenshot(page, filename: str) -> str:
    os.makedirs(SCREENSHOT_DIR, exist_ok=True)
    path = os.path.join(SCREENSHOT_DIR, filename)
    page.screenshot(path=path, full_page=False)
    log(f"Saved screenshot: {path}")
    return path


def unlock_passcode(page, use_keypad: bool = False) -> None:
    page.get_by_text("CHISPA Lounge").wait_for(state="visible", timeout=10000)
    if use_keypad:
        for d in "030804":
            page.locator("form button[type='button']", has_text=d).first.click()
    else:
        page.get_by_test_id("passcode-input").fill("030804")
    assert_unobstructed(page.get_by_test_id("passcode-submit"), "passcode-submit")
    page.get_by_test_id("passcode-submit").click()
    page.get_by_test_id("play-web-btn").wait_for(state="visible", timeout=10000)


def leave_game_via_modal(host_page) -> None:
    host_page.get_by_role("button", name="Salir").click()
    host_page.get_by_test_id("exit-confirm-modal").wait_for(state="visible", timeout=5000)
    host_page.get_by_test_id("exit-confirm-btn").click()
    host_page.get_by_text("Invitados (3)").wait_for(state="visible", timeout=10000)


def main() -> int:
    os.makedirs(SCREENSHOT_DIR, exist_ok=True)
    cmd = ["npm.cmd", "run", "preview", "--", "--port", "4173", "--strictPort"]
    log(f"Starting preview server: {' '.join(cmd)}")
    proc = subprocess.Popen(
        cmd,
        cwd=REPO_ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    errors = {"console": [], "pageerror": [], "http": []}
    seen_assets = set()

    try:
        wait_for_server(BASE_URL, timeout=30.0)
        log("Preview server is ready on http://localhost:4173")

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)

            # Host Context uses EXACT 360x800 narrow Android phone viewport matching user's device!
            host_ctx = browser.new_context(
                viewport={"width": 360, "height": 800},
                has_touch=True,
                is_mobile=True,
                device_scale_factor=3,
            )
            host_page = host_ctx.new_page()
            attach_hygiene_listeners(host_page, "host-360", errors)

            host_page.goto(BASE_URL, wait_until="networkidle")
            host_page.get_by_text("CHISPA Lounge").wait_for(state="visible")
            assert_images_loaded(host_page, "gate", seen_assets)
            unlock_passcode(host_page, use_keypad=True)
            assert_images_loaded(host_page, "onboarding", seen_assets)
            host_page.get_by_test_id("play-web-btn").click()

            host_page.get_by_test_id("player-name-input").fill("Jose")
            host_page.get_by_test_id("create-room-btn").click()
            room_code_el = host_page.get_by_test_id("room-code")
            room_code_el.wait_for(state="visible", timeout=10000)
            room_code = room_code_el.inner_text().strip()
            log(f"Host created room on 360x800 Android viewport: {room_code}")

            # Assert room code text NEVER overlaps with Invitar button on 360px phone!
            invitar_btn = host_page.get_by_role("button", name="Compartir sala")
            assert_boxes_dont_overlap(room_code_el, invitar_btn, "360px-room-code-vs-invitar")

            # Assert Quick 2x2 Game Selector shows all 4 games above the fold on 360x800!
            quick_nav = host_page.get_by_test_id("quick-game-nav")
            quick_nav.wait_for(state="visible", timeout=5000)
            nav_box = quick_nav.bounding_box()
            if not nav_box or nav_box["y"] + nav_box["height"] > 800:
                raise AssertionError(f"Quick 4-game nav not above the fold on 360x800: {nav_box}")

            # Assert real vertical scrolling works smoothly on 360x800 Android viewport!
            host_page.mouse.wheel(0, 700)
            time.sleep(0.35)
            scroll_y = host_page.evaluate("() => window.scrollY")
            if scroll_y < 300:
                raise AssertionError(f"Vertical scrolling failed on 360x800! scrollY={scroll_y}")
            log(f"Verified smooth vertical scroll on 360x800 (scrollY={scroll_y})")
            host_page.evaluate("() => window.scrollTo(0, 0)")
            time.sleep(0.25)

            # Guest 1 (iPhone 390x844) & Guest 2 (Laptop 1280x640)
            g1_ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                has_touch=True,
                is_mobile=True,
                device_scale_factor=2,
            )
            g1_page = g1_ctx.new_page()
            attach_hygiene_listeners(g1_page, "guest1", errors)
            g1_page.goto(f"{BASE_URL}/?room={room_code}", wait_until="networkidle")
            unlock_passcode(g1_page)
            g1_page.get_by_test_id("play-web-btn").click()
            g1_page.get_by_test_id("player-name-input").fill("Vale")
            g1_page.get_by_test_id("join-invite-btn").click()

            g2_ctx = browser.new_context(viewport={"width": 1280, "height": 640})
            g2_page = g2_ctx.new_page()
            attach_hygiene_listeners(g2_page, "guest2", errors)
            g2_page.goto(BASE_URL, wait_until="networkidle")
            unlock_passcode(g2_page)
            g2_page.get_by_test_id("play-web-btn").click()
            g2_page.get_by_test_id("player-name-input").fill("Cam")
            g2_page.get_by_test_id("join-code-input").fill(room_code)
            g2_page.get_by_test_id("join-room-btn").click()

            clients = [
                ("Jose", host_page, "360x800"),
                ("Vale", g1_page, "390x844"),
                ("Cam", g2_page, "1280x640"),
            ]

            for cname, cpage, vp in clients:
                cpage.get_by_text("Invitados (3)").wait_for(state="visible", timeout=10000)
                assert_no_overflow(cpage, f"lobby-{cname}-{vp}")
                assert_images_loaded(cpage, f"lobby-{cname}", seen_assets)

            save_screenshot(host_page, "lobby-360-fixed.png")

            # Verify Android Hardware Back Button (`go_back` -> `popstate`) in Lobby shows Exit Modal!
            host_page.go_back()
            host_page.get_by_test_id("exit-confirm-modal").wait_for(state="visible", timeout=5000)
            save_screenshot(host_page, "exit-modal-360.png")
            host_page.get_by_test_id("exit-cancel-btn").click()
            host_page.get_by_test_id("exit-confirm-modal").wait_for(state="hidden", timeout=5000)
            host_page.get_by_test_id("room-code").wait_for(state="visible", timeout=5000)
            log("Verified Android Back button triggers confirmation modal and stays in room on Cancel!")

            # -----------------------------------------------------------------
            # Game 1: Cartas de Noche + Background Reload Persistence!
            # -----------------------------------------------------------------
            host_page.get_by_test_id("start-cards-btn").scroll_into_view_if_needed()
            host_page.get_by_test_id("start-cards-btn").click()

            for cname, cpage, vp in clients:
                cpage.get_by_text("Carta 1/").wait_for(state="visible", timeout=10000)
                assert_no_overflow(cpage, f"cards-{cname}-{vp}")

            save_screenshot(host_page, "cards-360-fixed.png")

            host_page.get_by_test_id("cards-complete-btn").click()
            host_page.get_by_text("Carta 2/").wait_for(state="visible", timeout=10000)

            # Simulate Android killing & reloading the backgrounded app when switching back from WhatsApp!
            host_page.reload(wait_until="networkidle")
            host_page.get_by_text("Carta 2/").wait_for(state="visible", timeout=10000)
            assert_no_overflow(host_page, "cards-after-background-reload")
            log("Verified background reload persistence: restored straight into Carta 2 without losing game!")

            # Verify Hardware Back Button inside active game opens Exit Confirm Modal!
            host_page.go_back()
            host_page.get_by_test_id("exit-confirm-modal").wait_for(state="visible", timeout=5000)
            host_page.get_by_test_id("exit-cancel-btn").click()
            host_page.get_by_text("Carta 2/").wait_for(state="visible", timeout=5000)

            # Exit game cleanly via confirmation modal
            leave_game_via_modal(host_page)

            # -----------------------------------------------------------------
            # Game 2: La Botella
            # -----------------------------------------------------------------
            host_page.get_by_test_id("start-bottle-btn").scroll_into_view_if_needed()
            host_page.get_by_test_id("start-bottle-btn").click()
            for cname, cpage, vp in clients:
                cpage.get_by_role("heading", name="La Botella").wait_for(state="visible", timeout=10000)
                assert_no_overflow(cpage, f"bottle-{cname}-{vp}")
                assert_images_loaded(cpage, f"bottle-{cname}", seen_assets)

            host_page.get_by_test_id("bottle-spin-btn").click()
            host_page.get_by_test_id("bottle-choice-reto").wait_for(state="visible", timeout=10000)
            host_page.get_by_test_id("bottle-choice-reto").click()
            host_page.get_by_test_id("bottle-complete-btn").click()
            host_page.get_by_text("Ronda 2").wait_for(state="visible", timeout=10000)
            leave_game_via_modal(host_page)

            # -----------------------------------------------------------------
            # Game 3: El Impostor
            # -----------------------------------------------------------------
            host_page.get_by_test_id("start-impostor-btn").scroll_into_view_if_needed()
            host_page.get_by_test_id("start-impostor-btn").click()
            for cname, cpage, _ in clients:
                cpage.get_by_test_id("impostor-role-card").click()
                time.sleep(0.3)
                assert_images_loaded(cpage, f"impostor-{cname}", seen_assets)
            leave_game_via_modal(host_page)

            # -----------------------------------------------------------------
            # Game 4: Confesiones
            # -----------------------------------------------------------------
            host_page.get_by_test_id("start-confessions-btn").scroll_into_view_if_needed()
            host_page.get_by_test_id("start-confessions-btn").click()
            for cname, cpage, _ in clients:
                cpage.get_by_text("Pregunta secreta").wait_for(state="visible", timeout=10000)
                assert_images_loaded(cpage, f"confessions-{cname}", seen_assets)
            leave_game_via_modal(host_page)

            missing_assets = sorted(EXPECTED_ASSETS - seen_assets)
            if missing_assets:
                raise AssertionError(f"Missing assets check: {missing_assets}")

            if errors["console"] or errors["pageerror"] or errors["http"]:
                raise AssertionError(
                    "Console/Page/HTTP errors detected:\n"
                    + "\n".join(errors["console"] + errors["pageerror"] + errors["http"])
                )

            log("ALL 360px LAYOUT, TOUCH SCROLL, BACKGROUND PERSISTENCE & BACK-MODAL CHECKS PASSED!")
            host_ctx.close()
            g1_ctx.close()
            g2_ctx.close()
            browser.close()
        return 0
    finally:
        kill_process_tree(proc)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:  # noqa: BLE001
        print(f"[E2E] FAILURE: {exc}", file=sys.stderr, flush=True)
        sys.exit(1)
