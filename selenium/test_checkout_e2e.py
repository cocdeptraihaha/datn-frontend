"""E2E Selenium: khách vãng lai mua hàng trên storefront thật (tenant lshop).

Luồng: trang sản phẩm -> Mua ngay -> checkout COD -> trang xác nhận đơn.
Chạy cần backend (cổng 8000) và frontend (cổng 3000) đang chạy với dữ liệu seed.
"""

import os
import re
import time
from urllib.parse import urlparse

import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options as ChromeOptions
from selenium.webdriver.common.by import By
from selenium.webdriver.edge.options import Options as EdgeOptions
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

STOREFRONT_URL = os.getenv("STOREFRONT_URL", "http://lshop.localhost:3000").rstrip("/")
PRODUCT_SLUG = os.getenv("PRODUCT_SLUG", "san-pham-mau")
BROWSER = os.getenv("SELENIUM_BROWSER", "edge").lower()
HEADLESS = os.getenv("SELENIUM_HEADLESS", "1") != "0"
TIMEOUT = int(os.getenv("SELENIUM_TIMEOUT", "60"))


def _host_resolver_rule() -> str | None:
    host = urlparse(STOREFRONT_URL).hostname
    if not host or host in {"localhost", "127.0.0.1"}:
        return None
    return f"MAP {host} 127.0.0.1"


@pytest.fixture()
def driver():
    browser_options = EdgeOptions() if BROWSER == "edge" else ChromeOptions()
    if HEADLESS:
        browser_options.add_argument("--headless=new")
    browser_options.add_argument("--window-size=1366,900")
    browser_options.add_argument("--no-first-run")
    browser_options.add_argument("--no-default-browser-check")
    rule = _host_resolver_rule()
    if rule:
        browser_options.add_argument(f"--host-resolver-rules={rule}")
    if BROWSER != "edge":
        binary = os.getenv("CHROME_BINARY")
        if binary:
            browser_options.binary_location = binary

    driver = webdriver.Edge(options=browser_options) if BROWSER == "edge" else webdriver.Chrome(options=browser_options)
    try:
        yield driver
    finally:
        driver.quit()


def test_guest_checkout_cod(driver):
    wait = WebDriverWait(driver, TIMEOUT)

    driver.get(f"{STOREFRONT_URL}/products/{PRODUCT_SLUG}")
    wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "h1")))
    wait.until(EC.visibility_of_element_located((By.XPATH, "//span[contains(., 'Còn hàng')]")))

    wait.until(EC.element_to_be_clickable((By.XPATH, "//button[normalize-space(.)='Mua ngay']"))).click()

    wait.until(EC.url_contains("/checkout"))
    wait.until(EC.visibility_of_element_located((By.XPATH, "//h2[contains(., 'Thông tin giao hàng')]")))

    customer_name = "Selenium QA"
    phone = "09" + str(int(time.time()))[-8:]
    driver.find_element(By.CSS_SELECTOR, 'input[placeholder="Nguyễn Văn A"]').send_keys(customer_name)
    driver.find_element(By.CSS_SELECTOR, 'input[placeholder="0912345678"]').send_keys(phone)
    driver.find_element(By.CSS_SELECTOR, 'input[placeholder="Số nhà, tên đường, phường/xã..."]').send_keys("1 Đường Test")

    wait.until(EC.element_to_be_clickable((By.XPATH, "//button[contains(., 'Hoàn tất đặt hàng')]"))).click()

    wait.until(EC.url_contains("/checkout/success"))
    wait.until(EC.visibility_of_element_located((By.XPATH, "//h1[contains(., 'Đặt hàng thành công')]")))

    match = re.search(r"order_number=([^&]+)", driver.current_url)
    assert match, f"URL không chứa order_number: {driver.current_url}"
    order_number = match.group(1)
    assert re.fullmatch(r"ORD-[A-Z0-9]{4}-\d{14}", order_number), order_number

    body = driver.find_element(By.TAG_NAME, "body").text
    assert order_number in body
    assert customer_name in body
    assert phone in body
    assert "thanh toán tiền mặt" in body.lower()
