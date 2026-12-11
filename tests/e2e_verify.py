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
        "() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })"
    )
    if dims["sw"] > dims["iw"]:
        raise AssertionError(
            f"Horizontal overflow on {label}: scrollWidth={dims['sw']} > innerWidth={dims['iw']}"
        )


def assert_unobstructed(locator, label: str) -> None:
    """Guarantees the element is visible and document.elementFromPoint hits inside it (not covered by any floating bar)."""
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
                    f"Broken asset image on {label}: {img['src']} (complete={img['complete']}, naturalWidth={img['naturalWidth']})"
                )
            seen_assets.add(img["src"])
        elif img["visible"] and (not img["complete"] or img["naturalWidth"] <= 0):
            raise AssertionError(
                f"Broken visible image on {label}: {img['src']} (complete={img['complete']}, naturalWidth={img['naturalWidth']})"
            )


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
    screenshots = {}

    try:
        wait_for_server(BASE_URL, timeout=30.0)
        log("Preview server is ready on http://localhost:4173")

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)

            # -----------------------------------------------------------------
            # 1. Host Context (390x844 mobile) + Guest 1 (412x915) + Guest 2 (1280x640 short laptop!)
            # -----------------------------------------------------------------
            host_ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                has_touch=True,
                is_mobile=True,
                device_scale_factor=2,
            )
            host_page = host_ctx.new_page()
            attach_hygiene_listeners(host_page, "host", errors)

            host_page.goto(BASE_URL, wait_until="networkidle")
            host_page.get_by_text("CHISPA Lounge").wait_for(state="visible")

            for forbidden_testid in [
                "player-name-input",
                "create-room-btn",
                "room-code",
                "play-web-btn",
            ]:
                if host_page.get_by_test_id(forbidden_testid).count() > 0:
                    raise AssertionError(
                        f"Passcode gate leaked protected element: {forbidden_testid}"
                    )

            assert_no_overflow(host_page, "gate")
            assert_images_loaded(host_page, "gate", seen_assets)
            screenshots["gate"] = save_screenshot(host_page, "gate.png")

            # Wrong PIN -> error
            host_page.get_by_test_id("passcode-input").fill("123456")
            host_page.get_by_test_id("passcode-submit").click()
            err_el = host_page.get_by_test_id("passcode-error")
            err_el.wait_for(state="visible", timeout=5000)
            if "Clave incorrecta" not in err_el.inner_text():
                raise AssertionError(f"Unexpected passcode error: {err_el.inner_text()}")

            # Correct PIN via keypad -> Onboarding
            unlock_passcode(host_page, use_keypad=True)
            host_page.get_by_text("Experiencia CHISPA").wait_for(state="visible")
            time.sleep(0.3)
            assert_no_overflow(host_page, "onboarding-android")
            assert_images_loaded(host_page, "onboarding-android", seen_assets)
            assert_unobstructed(host_page.get_by_test_id("play-web-btn"), "onboarding-play-web")
            screenshots["onboarding"] = save_screenshot(host_page, "onboarding.png")

            host_page.get_by_test_id("tab-iphone").click()
            host_page.get_by_text("Acceso directo en iPhone con Safari").wait_for(state="visible")

            # PWA manifest + icons + /api/health + Service Worker
            manifest_resp = host_ctx.request.get(f"{BASE_URL}/manifest.webmanifest")
            if manifest_resp.status != 200:
                raise AssertionError(f"manifest.webmanifest returned {manifest_resp.status}")
            manifest = json.loads(manifest_resp.text())
            icon_sizes = {icon.get("sizes") for icon in manifest.get("icons", [])}
            if "192x192" not in icon_sizes or "512x512" not in icon_sizes:
                raise AssertionError("Manifest missing 192x192 or 512x512 icons")

            sw_active = host_page.evaluate(
                """async () => {
                    if (!('serviceWorker' in navigator)) return false;
                    const reg = await navigator.serviceWorker.ready;
                    return Boolean(reg && reg.active);
                }"""
            )
            if not sw_active:
                raise AssertionError("Service Worker did not resolve active")

            # Enter Home & Create Room
            host_page.get_by_test_id("play-web-btn").click()
            host_page.get_by_test_id("player-name-input").wait_for(state="visible")
            assert_no_overflow(host_page, "home")
            assert_images_loaded(host_page, "home", seen_assets)
            assert_unobstructed(host_page.get_by_test_id("create-room-btn"), "create-room-btn")

            host_page.get_by_test_id("player-name-input").fill("Vale")
            host_page.get_by_test_id("create-room-btn").click()
            room_code_el = host_page.get_by_test_id("room-code")
            room_code_el.wait_for(state="visible", timeout=10000)
            room_code = room_code_el.inner_text().strip()
            log(f"Host created room: {room_code}")

            # Guest 1 (Android 412x915)
            g1_ctx = browser.new_context(
                viewport={"width": 412, "height": 915},
                has_touch=True,
                is_mobile=True,
                device_scale_factor=2,
            )
            g1_page = g1_ctx.new_page()
            attach_hygiene_listeners(g1_page, "guest1", errors)
            g1_page.goto(f"{BASE_URL}/?room={room_code}", wait_until="networkidle")
            unlock_passcode(g1_page)
            g1_page.get_by_test_id("play-web-btn").click()
            g1_page.get_by_test_id("player-name-input").fill("Diego")
            g1_page.get_by_test_id("join-invite-btn").click()
            g1_page.get_by_test_id("room-code").wait_for(state="visible", timeout=10000)

            # Guest 2 (Short Desktop/Laptop 1280x640 — reproduces exact viewport class of user screenshot!)
            g2_ctx = browser.new_context(
                viewport={"width": 1280, "height": 640},
            )
            g2_page = g2_ctx.new_page()
            attach_hygiene_listeners(g2_page, "guest2", errors)
            g2_page.goto(BASE_URL, wait_until="networkidle")
            unlock_passcode(g2_page)
            g2_page.get_by_test_id("play-web-btn").click()
            g2_page.get_by_test_id("player-name-input").fill("Cam")
            g2_page.get_by_test_id("join-code-input").fill(room_code)
            g2_page.get_by_test_id("join-room-btn").click()
            g2_page.get_by_test_id("room-code").wait_for(state="visible", timeout=10000)

            clients = [
                ("Vale", host_page, "390x844"),
                ("Diego", g1_page, "412x915"),
                ("Cam", g2_page, "1280x640"),
            ]

            for cname, cpage, vp in clients:
                cpage.get_by_text("Invitados (3)").wait_for(state="visible", timeout=10000)
                assert_no_overflow(cpage, f"lobby-{cname}-{vp}")
                assert_images_loaded(cpage, f"lobby-{cname}", seen_assets)

            # Verify ALL 4 game start buttons on Host are 100% unobstructed
            for btn_id in [
                "start-cards-btn",
                "start-bottle-btn",
                "start-impostor-btn",
                "start-confessions-btn",
            ]:
                assert_unobstructed(host_page.get_by_test_id(btn_id), f"lobby-{btn_id}")

            host_page.evaluate("window.scrollTo(0, 0)")
            time.sleep(0.3)
            screenshots["lobby-top"] = save_screenshot(host_page, "lobby-top.png")
            host_page.get_by_test_id("start-bottle-btn").scroll_into_view_if_needed()
            time.sleep(0.25)
            screenshots["lobby-bottle"] = save_screenshot(host_page, "lobby-bottle.png")

            # -----------------------------------------------------------------
            # 2. Game 1: Cartas de Noche
            # -----------------------------------------------------------------
            host_page.get_by_test_id("start-cards-btn").scroll_into_view_if_needed()
            host_page.get_by_test_id("start-cards-btn").click()
            for cname, cpage, vp in clients:
                cpage.get_by_text("Carta 1/").wait_for(state="visible", timeout=10000)
                assert_no_overflow(cpage, f"cards-{cname}-{vp}")
                assert_images_loaded(cpage, f"cards-{cname}", seen_assets)

            assert_unobstructed(host_page.get_by_test_id("cards-skip-btn"), "cards-skip-btn")
            assert_unobstructed(host_page.get_by_test_id("cards-complete-btn"), "cards-complete-btn")
            time.sleep(0.35)
            screenshots["cards"] = save_screenshot(host_page, "cards.png")

            host_page.get_by_test_id("cards-complete-btn").click()
            for cname, cpage, _ in clients:
                cpage.get_by_text("Carta 2/").wait_for(state="visible", timeout=10000)

            # Floating reaction check (never obstructs buttons!)
            g1_page.get_by_role("button", name="Reaccionar 🔥").click()
            host_page.locator("div.pointer-events-none").get_by_text("Diego").wait_for(
                state="visible", timeout=10000
            )
            assert_unobstructed(host_page.get_by_test_id("cards-complete-btn"), "cards-complete-during-reaction")
            log("Game 1 (Cartas de Noche) verified unobstructed across all viewports")

            # -----------------------------------------------------------------
            # 3. Game 2: La Botella
            # -----------------------------------------------------------------
            host_page.get_by_role("button", name="Salir").click()
            host_page.get_by_text("Invitados (3)").wait_for(state="visible", timeout=10000)

            host_page.get_by_test_id("start-bottle-btn").scroll_into_view_if_needed()
            host_page.get_by_test_id("start-bottle-btn").click()

            for cname, cpage, vp in clients:
                cpage.get_by_role("heading", name="La Botella").wait_for(state="visible", timeout=10000)
                assert_no_overflow(cpage, f"bottle-ready-{cname}-{vp}")
                assert_images_loaded(cpage, f"bottle-ready-{cname}", seen_assets)

            assert_unobstructed(host_page.get_by_test_id("bottle-spin-btn"), "bottle-spin-btn")
            time.sleep(0.3)
            screenshots["bottle-ready"] = save_screenshot(host_page, "bottle-ready.png")

            # Spin the bottle!
            host_page.get_by_test_id("bottle-spin-btn").click()
            # Wait for 2.45s spin animation to land and reveal choices
            host_page.get_by_test_id("bottle-choice-reto").wait_for(state="visible", timeout=10000)
            assert_unobstructed(host_page.get_by_test_id("bottle-choice-reto"), "bottle-choice-reto")
            screenshots["bottle-landed"] = save_screenshot(host_page, "bottle-landed.png")

            host_page.get_by_test_id("bottle-choice-reto").click()
            host_page.get_by_test_id("bottle-complete-btn").wait_for(state="visible", timeout=10000)
            assert_unobstructed(host_page.get_by_test_id("bottle-complete-btn"), "bottle-complete-btn")
            screenshots["bottle-challenge"] = save_screenshot(host_page, "bottle-challenge.png")

            host_page.get_by_test_id("bottle-complete-btn").click()
            for _, cpage, _ in clients:
                cpage.get_by_text("Ronda 2").wait_for(state="visible", timeout=10000)
            log("Game 2 (La Botella) spin, choices, challenge, and turn handoff verified!")

            # -----------------------------------------------------------------
            # 4. Game 3: El Impostor (specifically testing the exact screen from user screenshot!)
            # -----------------------------------------------------------------
            host_page.get_by_role("button", name="Salir").click()
            host_page.get_by_text("Invitados (3)").wait_for(state="visible", timeout=10000)

            host_page.get_by_test_id("start-impostor-btn").scroll_into_view_if_needed()
            host_page.get_by_test_id("start-impostor-btn").click()

            # Check unobstructed card AND debate button on BOTH mobile (390x844) and short desktop (1280x640)!
            for cname, cpage, vp in clients:
                card_loc = cpage.get_by_test_id("impostor-role-card")
                assert_unobstructed(card_loc, f"impostor-card-closed-{cname}-{vp}")

            assert_unobstructed(
                host_page.get_by_test_id("impostor-start-discuss-btn"),
                "host-impostor-start-discuss-mobile",
            )

            # Save screenshot of the exact previously-broken screen on both mobile and desktop!
            screenshots["impostor-unobstructed-mobile"] = save_screenshot(
                host_page, "impostor-unobstructed-mobile.png"
            )
            screenshots["impostor-unobstructed-desktop"] = save_screenshot(
                g2_page, "impostor-unobstructed-desktop.png"
            )

            # Click to reveal on all 3 clients, verify roles, AND click to hide & re-open!
            impostor_clients = []
            crew_clients = []
            for cname, cpage, vp in clients:
                cpage.get_by_test_id("impostor-role-card").click()
                time.sleep(0.35)
                assert_images_loaded(cpage, f"impostor-open-{cname}", seen_assets)
                if cpage.get_by_text("ERES EL IMPOSTOR").is_visible():
                    impostor_clients.append((cname, cpage))
                else:
                    cpage.get_by_text("Palabra secreta").wait_for(state="visible", timeout=5000)
                    crew_clients.append((cname, cpage))

            if len(impostor_clients) != 1 or len(crew_clients) != 2:
                raise AssertionError(
                    f"Expected 1 impostor and 2 crew, got {len(impostor_clients)} / {len(crew_clients)}"
                )

            impostor_name, impostor_page = impostor_clients[0]
            screenshots["impostor-open"] = save_screenshot(impostor_page, "impostor-open.png")

            # Verify card hides cleanly when tapped again!
            host_page.get_by_test_id("impostor-role-card").click()
            host_page.get_by_text("Revelar identidad secreta").wait_for(state="visible", timeout=5000)

            # Click "Todos vieron su carta → Empezar debate" -> "Abrir votación secreta"
            assert_unobstructed(
                host_page.get_by_test_id("impostor-start-discuss-btn"),
                "impostor-start-discuss-after-flip",
            )
            host_page.get_by_test_id("impostor-start-discuss-btn").click()
            open_vote_btn = host_page.get_by_test_id("impostor-open-vote-btn")
            assert_unobstructed(open_vote_btn, "impostor-open-vote-btn")
            open_vote_btn.click()

            for cname, cpage, _ in clients:
                cpage.get_by_text("¿Quién es el Impostor?").wait_for(state="visible", timeout=10000)
                vote_btn = cpage.locator("button", has_text=impostor_name).first
                assert_unobstructed(vote_btn, f"impostor-vote-{cname}")
                vote_btn.click()

            for cname, cpage, vp in clients:
                cpage.get_by_text("¡Atraparon al Impostor!").wait_for(state="visible", timeout=10000)
                assert_no_overflow(cpage, f"impostor-results-{cname}-{vp}")

            log("Game 3 (El Impostor) card flip + debate CTA + voting verified 100% unobstructed!")

            # -----------------------------------------------------------------
            # 5. Game 4: ¿Quién lo dijo?
            # -----------------------------------------------------------------
            host_page.get_by_role("button", name="Salir").click()
            host_page.get_by_text("Invitados (3)").wait_for(state="visible", timeout=10000)

            host_page.get_by_test_id("start-confessions-btn").scroll_into_view_if_needed()
            host_page.get_by_test_id("start-confessions-btn").click()
            for cname, cpage, vp in clients:
                cpage.get_by_text("Pregunta secreta").wait_for(state="visible", timeout=10000)
                cpage.locator("textarea").fill(f"Confesión elegante de {cname}")
                submit_btn = cpage.get_by_role("button", name="Enviar en secreto")
                assert_unobstructed(submit_btn, f"confession-submit-{cname}")
                submit_btn.click()

            for cname, cpage, _ in clients:
                cpage.get_by_text("¿Quién escribió esta confesión?").wait_for(state="visible", timeout=10000)
                assert_images_loaded(cpage, f"confessions-{cname}", seen_assets)
                cpage.locator("button", has_text="Vale").first.click()

            for _, cpage, _ in clients:
                cpage.get_by_text("Lo escribió:").wait_for(state="visible", timeout=10000)

            log("Game 4 (Confesiones) verified!")

            # Verify all 9 assets loaded with naturalWidth > 0
            missing_assets = sorted(EXPECTED_ASSETS - seen_assets)
            if missing_assets:
                raise AssertionError(
                    f"Some expected /assets/*.png images were never rendered/checked: {missing_assets}"
                )

            if errors["console"] or errors["pageerror"] or errors["http"]:
                raise AssertionError(
                    "Console/Page/HTTP errors detected:\n"
                    + "\n".join(errors["console"] + errors["pageerror"] + errors["http"])
                )

            log("ALL 4 GAMES, HIT-TESTING (ZERO OVERLAP), 9 LUXURY ASSETS & HYGIENE CHECKS PASSED!")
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
