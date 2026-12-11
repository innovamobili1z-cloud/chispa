import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:4173"
SCREENSHOT_DIR = (
    r"C:\Users\programador1\.gemini\antigravity\scratch\teamwork_tmp"
    r"\1de5f191-8ad8-4505-a82d-4a6b93397198\screenshots"
)
REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

EXPECTED_ASSETS = {
    "/assets/chispa-mascot.png",
    "/assets/gate-hero.png",
    "/assets/install-guide.png",
    "/assets/game-impostor.png",
    "/assets/game-confessions.png",
    "/assets/game-cards.png",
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
    page.get_by_text("Acceso Privado CHISPA").wait_for(state="visible", timeout=10000)
    if use_keypad:
        for d in "030804":
            page.locator("form button[type='button']", has_text=d).first.click()
    else:
        page.get_by_test_id("passcode-input").fill("030804")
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
            # 1. Host Context (390x844) - Passcode Gate & PWA & Onboarding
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
            host_page.get_by_text("Acceso Privado CHISPA").wait_for(state="visible")

            # Assert locked: Home/Lobby/Game UI cannot be seen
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

            # Wrong PIN -> error + stays locked
            host_page.get_by_test_id("passcode-input").fill("123456")
            host_page.get_by_test_id("passcode-submit").click()
            err_el = host_page.get_by_test_id("passcode-error")
            err_el.wait_for(state="visible", timeout=5000)
            err_text = err_el.inner_text()
            if "Clave incorrecta" not in err_text:
                raise AssertionError(f"Unexpected passcode error text: {err_text}")
            if host_page.get_by_test_id("player-name-input").count() > 0:
                raise AssertionError("Unlocked after wrong passcode!")
            time.sleep(0.45)
            assert_no_overflow(host_page, "gate-error")
            screenshots["gate-error"] = save_screenshot(host_page, "gate-error.png")

            # Correct PIN via keypad -> Post-Key Onboarding
            unlock_passcode(host_page, use_keypad=True)
            host_page.get_by_text("Lleva CHISPA como App").wait_for(state="visible")
            host_page.get_by_text("Cómo crear acceso directo en Android").wait_for(
                state="visible"
            )
            time.sleep(0.35)
            assert_no_overflow(host_page, "onboarding-android")
            assert_images_loaded(host_page, "onboarding-android", seen_assets)
            screenshots["onboarding-android"] = save_screenshot(
                host_page, "onboarding-android.png"
            )

            # Switch to iPhone tab
            host_page.get_by_test_id("tab-iphone").click()
            host_page.get_by_text("Cómo instalar en iPhone con Safari").wait_for(
                state="visible"
            )
            time.sleep(0.35)
            assert_no_overflow(host_page, "onboarding-iphone")
            assert_images_loaded(host_page, "onboarding-iphone", seen_assets)
            screenshots["onboarding-iphone"] = save_screenshot(
                host_page, "onboarding-iphone.png"
            )

            # -----------------------------------------------------------------
            # 2. PWA & API Endpoint Verification
            # -----------------------------------------------------------------
            manifest_resp = host_ctx.request.get(f"{BASE_URL}/manifest.webmanifest")
            if manifest_resp.status != 200:
                raise AssertionError(
                    f"manifest.webmanifest returned {manifest_resp.status}"
                )
            manifest = json.loads(manifest_resp.text())
            icon_sizes = {icon.get("sizes") for icon in manifest.get("icons", [])}
            if "192x192" not in icon_sizes or "512x512" not in icon_sizes:
                raise AssertionError(
                    f"Manifest missing 192x192 or 512x512 icons: {manifest.get('icons')}"
                )
            for icon_path in [
                "/icons/icon-192.png",
                "/icons/icon-512.png",
                "/icons/icon-maskable-512.png",
                "/icons/apple-touch-icon.png",
            ]:
                ir = host_ctx.request.get(f"{BASE_URL}{icon_path}")
                if ir.status != 200:
                    raise AssertionError(f"Icon {icon_path} returned {ir.status}")

            health_resp = host_ctx.request.get(f"{BASE_URL}/api/health")
            if health_resp.status != 200:
                raise AssertionError(f"/api/health returned {health_resp.status}")
            health_json = health_resp.json()
            if not health_json.get("ok"):
                raise AssertionError(f"/api/health ok != true: {health_json}")

            sw_active = host_page.evaluate(
                """async () => {
                    if (!('serviceWorker' in navigator)) return false;
                    const reg = await navigator.serviceWorker.ready;
                    return Boolean(reg && reg.active);
                }"""
            )
            if not sw_active:
                raise AssertionError("Service Worker did not resolve with active worker")
            log("PWA manifest, icons, /api/health, and active Service Worker verified")

            # Enter web app (Home)
            host_page.get_by_test_id("play-web-btn").click()
            host_page.get_by_test_id("player-name-input").wait_for(state="visible")
            time.sleep(0.35)
            assert_no_overflow(host_page, "home")
            assert_images_loaded(host_page, "home", seen_assets)
            screenshots["home"] = save_screenshot(host_page, "home.png")

            # Host creates room
            host_page.get_by_test_id("player-name-input").fill("Vale")
            host_page.get_by_test_id("create-room-btn").click()
            room_code_el = host_page.get_by_test_id("room-code")
            room_code_el.wait_for(state="visible", timeout=10000)
            room_code = room_code_el.inner_text().strip()
            if len(room_code) != 4:
                raise AssertionError(f"Expected 4-char room code, got: {room_code!r}")
            log(f"Host created room: {room_code}")

            # -----------------------------------------------------------------
            # 3. Guest 1 (412x915) via ?room=CODE & Guest 2 (375x667) manual
            # -----------------------------------------------------------------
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
            g1_page.get_by_text(f"Sala {room_code}").wait_for(state="visible")
            g1_page.get_by_test_id("play-web-btn").click()
            g1_page.get_by_test_id("player-name-input").fill("Diego")
            g1_page.get_by_test_id("join-invite-btn").click()
            g1_page.get_by_test_id("room-code").wait_for(state="visible", timeout=10000)
            assert_no_overflow(g1_page, "lobby-guest1-412x915")

            g2_ctx = browser.new_context(
                viewport={"width": 375, "height": 667},
                has_touch=True,
                is_mobile=True,
                device_scale_factor=2,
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
            assert_no_overflow(g2_page, "lobby-guest2-375x667")

            clients = [
                ("Vale", host_page, "390x844"),
                ("Diego", g1_page, "412x915"),
                ("Cam", g2_page, "375x667"),
            ]

            for cname, cpage, vp in clients:
                cpage.get_by_text("Jugadores (3)").wait_for(
                    state="visible", timeout=10000
                )
                for pname, _, _ in clients:
                    cpage.get_by_text(pname, exact=True).first.wait_for(
                        state="visible", timeout=10000
                    )
                assert_no_overflow(cpage, f"lobby-{cname}-{vp}")
                assert_images_loaded(cpage, f"lobby-{cname}", seen_assets)

            time.sleep(0.35)
            screenshots["lobby"] = save_screenshot(host_page, "lobby.png")
            log("All 3 clients synced in Lobby")

            # -----------------------------------------------------------------
            # 4. Round 1: El Impostor
            # -----------------------------------------------------------------
            host_page.get_by_test_id("start-impostor-btn").click()
            for cname, cpage, vp in clients:
                cpage.get_by_test_id("impostor-role-card").wait_for(
                    state="visible", timeout=10000
                )
                cpage.get_by_test_id("impostor-role-card").click()
            time.sleep(0.7)  # wait for 3D spring flip animation

            impostor_clients = []
            crew_clients = []
            for cname, cpage, vp in clients:
                assert_no_overflow(cpage, f"impostor-flipped-{cname}-{vp}")
                assert_images_loaded(cpage, f"impostor-flipped-{cname}", seen_assets)
                is_imp = cpage.get_by_text("ERES EL IMPOSTOR").is_visible()
                if is_imp:
                    impostor_clients.append((cname, cpage))
                    imp_img = cpage.locator('img[src="/assets/role-impostor.png"]')
                    if imp_img.count() == 0:
                        raise AssertionError(
                            f"Impostor {cname} missing /assets/role-impostor.png"
                        )
                else:
                    cpage.get_by_text("Tu palabra secreta es").wait_for(
                        state="visible", timeout=5000
                    )
                    crew_clients.append((cname, cpage))
                    crew_img = cpage.locator('img[src="/assets/role-crew.png"]')
                    if crew_img.count() == 0:
                        raise AssertionError(
                            f"Crew {cname} missing /assets/role-crew.png"
                        )

            if len(impostor_clients) != 1 or len(crew_clients) != 2:
                raise AssertionError(
                    f"Expected 1 impostor and 2 crew, got {len(impostor_clients)} impostor(s), {len(crew_clients)} crew"
                )

            impostor_name, impostor_page = impostor_clients[0]
            screenshots["impostor-flipped"] = save_screenshot(
                impostor_page, "impostor-flipped.png"
            )
            log(f"Impostor verified: {impostor_name}")

            # Advance to discuss -> vote
            host_page.get_by_role(
                "button", name="Todos vieron su carta → Empezar debate"
            ).click()
            host_page.get_by_role(
                "button", name="Abrir votación secreta"
            ).wait_for(state="visible", timeout=10000)
            host_page.get_by_role("button", name="Abrir votación secreta").click()

            for cname, cpage, _ in clients:
                cpage.get_by_text("¿Quién es el Impostor?").wait_for(
                    state="visible", timeout=10000
                )
                cpage.locator("button", has_text=impostor_name).first.click()

            for cname, cpage, vp in clients:
                cpage.get_by_text("¡Atraparon al Impostor!").wait_for(
                    state="visible", timeout=10000
                )
                cpage.get_by_text("Quién votó por quién").wait_for(
                    state="visible", timeout=10000
                )
                cpage.get_by_text("Marcador").wait_for(
                    state="visible", timeout=10000
                )
                assert_no_overflow(cpage, f"impostor-results-{cname}-{vp}")
                assert_images_loaded(cpage, f"impostor-results-{cname}", seen_assets)

            time.sleep(0.45)
            screenshots["impostor-results"] = save_screenshot(
                host_page, "impostor-results.png"
            )
            log("Round 1 (El Impostor) synced and verified across all 3 clients")

            # -----------------------------------------------------------------
            # 5. Round 2: ¿Quién lo dijo? (Confessions)
            # -----------------------------------------------------------------
            host_page.get_by_role("button", name="Salir").click()
            for _, cpage, _ in clients:
                cpage.get_by_text("Jugadores (3)").wait_for(
                    state="visible", timeout=10000
                )

            host_page.get_by_test_id("start-confessions-btn").click()
            for cname, cpage, vp in clients:
                cpage.get_by_text("Pregunta secreta").wait_for(
                    state="visible", timeout=10000
                )
                assert_no_overflow(cpage, f"confessions-write-{cname}-{vp}")
                cpage.locator("textarea").fill(f"Confesión secreta de {cname}")
                cpage.get_by_role("button", name="Enviar en secreto").click()

            for cname, cpage, vp in clients:
                cpage.get_by_text("¿Quién crees que escribió esto?").wait_for(
                    state="visible", timeout=10000
                )
                assert_no_overflow(cpage, f"confessions-guess-{cname}-{vp}")
                assert_images_loaded(cpage, f"confessions-{cname}", seen_assets)

            time.sleep(0.35)
            screenshots["confessions"] = save_screenshot(host_page, "confessions.png")

            for cname, cpage, _ in clients:
                cpage.locator("button", has_text="Vale").first.click()

            for cname, cpage, vp in clients:
                cpage.get_by_text("Lo escribió:").wait_for(
                    state="visible", timeout=10000
                )
                cpage.get_by_text("Puntos actuales").wait_for(
                    state="visible", timeout=10000
                )
                assert_no_overflow(cpage, f"confessions-reveal-{cname}-{vp}")

            log("Round 2 (Confessions) synced and verified across all 3 clients")

            # -----------------------------------------------------------------
            # 6. Round 3: Cartas de Fiesta + Floating Reaction
            # -----------------------------------------------------------------
            host_page.get_by_role("button", name="Salir").click()
            for _, cpage, _ in clients:
                cpage.get_by_text("Jugadores (3)").wait_for(
                    state="visible", timeout=10000
                )

            host_page.get_by_test_id("start-cards-btn").click()
            for cname, cpage, vp in clients:
                cpage.get_by_text("Carta 1/").wait_for(
                    state="visible", timeout=10000
                )
                cpage.get_by_test_id("cards-streak").wait_for(
                    state="visible", timeout=10000
                )
                assert_no_overflow(cpage, f"cards-{cname}-{vp}")
                assert_images_loaded(cpage, f"cards-{cname}", seen_assets)

            time.sleep(0.4)
            screenshots["cards"] = save_screenshot(host_page, "cards.png")

            # Tap "¡Cumplido!" on active player (or Host)
            advancer = host_page
            for _, cpage, _ in clients:
                if cpage.get_by_text("(¡Tú!)").is_visible():
                    advancer = cpage
                    break
            advancer.get_by_role("button", name="¡Cumplido! (+1 pt)").click()

            for cname, cpage, _ in clients:
                cpage.get_by_text("Carta 2/").wait_for(
                    state="visible", timeout=10000
                )
                streak_txt = cpage.get_by_test_id("cards-streak").inner_text()
                if "1" not in streak_txt:
                    raise AssertionError(
                        f"Expected streak 1 on {cname}, got: {streak_txt!r}"
                    )

            # Floating reaction from Guest 1 -> visible on Host
            g1_page.get_by_role("button", name="Reaccionar 🔥").click()
            host_page.locator("div.pointer-events-none").get_by_text("Diego").wait_for(
                state="visible", timeout=10000
            )
            log("Round 3 (Cards) + floating reaction sync verified across clients")

            # Check all 8 expected /assets/*.png were loaded cleanly
            missing_assets = sorted(EXPECTED_ASSETS - seen_assets)
            if missing_assets:
                raise AssertionError(
                    f"Some expected /assets/*.png images were never rendered/checked: {missing_assets}"
                )

            if errors["console"] or errors["pageerror"] or errors["http"]:
                raise AssertionError(
                    "Console/Page/HTTP errors detected:\n"
                    + "\n".join(
                        errors["console"] + errors["pageerror"] + errors["http"]
                    )
                )

            log("ALL E2E, PWA, ASSET, RESPONSIVE & HYGIENE CHECKS PASSED!")
            for key, path in screenshots.items():
                log(f"  {key}: {path}")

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
