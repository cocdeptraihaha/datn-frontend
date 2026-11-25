# Selenium E2E

Test Selenium (Python) chạy trên môi trường local thật: backend `:8000`, frontend `:3000`, tenant `lshop`.

## Cài đặt

```bash
cd frontend/selenium
python -m venv .venv
.venv/Scripts/activate        # PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Chạy

Cần backend và frontend đang chạy trước:

```bash
cd backend && php artisan serve
cd frontend && npm run dev
```

Sau đó:

```bash
cd frontend/selenium
.venv/Scripts/activate
python -m pytest -v
```

## Biến môi trường

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `STOREFRONT_URL` | `http://lshop.localhost:3000` | URL storefront tenant |
| `PRODUCT_SLUG` | `san-pham-mau` | Slug sản phẩm test |
| `SELENIUM_BROWSER` | `edge` | `edge` hoặc `chrome` |
| `CHROME_BINARY` | — | Đường dẫn Chrome/Chromium khi dùng `chrome` |
| `SELENIUM_HEADLESS` | `1` | Đặt `0` để xem trình duyệt chạy |
| `SELENIUM_TIMEOUT` | `60` | Giây chờ mỗi bước (lần đầu Next dev compile lâu) |

## Lưu ý

- Test tạo đơn COD thật và **trừ tồn kho 1** của sản phẩm test mỗi lần chạy.
- Selenium Manager tự tải driver khớp Edge/Chrome; cần mạng lần chạy đầu.
- Tên khách dùng chung `Selenium QA`; số điện thoại sinh theo timestamp nên mỗi lần chạy tạo customer mới.
