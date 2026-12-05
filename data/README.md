# Synthetic Customer Dataset (GDPR-Compliant)

Thư mục này chứa tập dữ liệu khách hàng giả lập phục vụ kiểm thử hiệu năng (Performance/Load Testing) với **k6** và kiểm thử hướng dữ liệu (Data-Driven Testing) cho hệ thống **Medusa.js E-Commerce**. Toàn bộ dữ liệu được sinh tự động bằng Python `Faker` và đã được kiểm toán tuân thủ nghiêm ngặt quy định **GDPR** (0% thông tin định danh cá nhân thật - PII).

## 1. Danh sách tệp dữ liệu

* `medusa_synthetic_customers_1k.csv`: Tập dữ liệu gồm **1.000 bản ghi** định dạng CSV (UTF-8), dùng làm nguồn đầu vào chính cho kịch bản k6 (`k6/k6_load_test.js`).
* `customers_1000.json`: Bản sao tương đương gồm **1.000 bản ghi** định dạng JSON phục vụ kiểm thử API hoặc tích hợp công cụ khác.

---

## 2. Cấu trúc 8 cột dữ liệu trong file CSV

| Tên cột (Column) | Kiểu dữ liệu | Định dạng / Ràng buộc | Quy tắc ẩn danh hóa GDPR |
| :--- | :--- | :--- | :--- |
| `customer_id` | String | `cust_syn_0001` đến `cust_syn_1000` | Mã định danh giả lập đánh số tuần tự |
| `first_name` | String | Chuỗi UTF-8 (1–50 ký tự) | Tên ngẫu nhiên sinh qua Python Faker (`en_US`, `vi_VN`) |
| `last_name` | String | Chuỗi UTF-8 (1–50 ký tự) | Họ ngẫu nhiên sinh qua Python Faker (`en_US`, `vi_VN`) |
| `email` | String | Email duy nhất chuẩn RFC 5322 | Chỉ sử dụng tên miền giả lập `@testmail.io` hoặc `@example.com` |
| `phone` | String | Định dạng quốc tế E.164 (`+84...`, `+1...`, `+95...`) | Chuỗi số thuê bao ngẫu nhiên không có thật |
| `address_1` | String | Số nhà và tên đường | Địa chỉ đường phố giả lập |
| `postal_code` | String | 5–10 ký tự chữ/số | Mã bưu chính giả khớp với vùng quốc gia |
| `country_code` | String | Chuẩn ISO 3166-1 alpha-2 (`vn`, `us`, `mm`) | Giới hạn trong 3 thị trường mục tiêu của Storefront |

---

## 3. Giải thích 50 dòng dữ liệu biên (`cust_syn_0951` đến `cust_syn_1000`)

Tập dữ liệu được chia làm hai phần nhằm đánh giá đồng thời hiệu năng thông thường và khả năng chịu lỗi (fault tolerance) của API Backend:

* **950 bản ghi chuẩn (95% — `cust_syn_0001` đến `cust_syn_0950`):** Mô phỏng dữ liệu khách hàng hợp lệ thông thường trên các thị trường Việt Nam (`vn`), Mỹ (`us`) và Myanmar (`mm`).
* **50 bản ghi biên (5% — `cust_syn_0951` đến `cust_syn_1000`):** Được tiêm chủ đích các giá trị biên (Boundary Edge Cases) để kiểm tra khả năng phân tích cú pháp (parsing) và xử lý chuỗi của Medusa.js API dưới tải cao:
  1. **Ký tự Unicode có dấu phức tạp & dấu gạch nối trong tên (`first_name`):** Kết hợp tên gốc với hậu tố `-Nguyễn'Äö` để kiểm tra khả năng mã hóa UTF-8 và thoát ký tự nháy đơn (`'`) khi lưu vào PostgreSQL.
  2. **Chuỗi địa chỉ chạm ngưỡng độ dài tối đa (`address_1`):** Chuỗi địa chỉ dài ~120 ký tự (`Boundary Max Length Street Block {idx} XXX...`) nhằm kiểm tra giới hạn cột văn bản và tràn bộ đệm payload.
  3. **Mã bưu chính có dấu gạch nối (`postal_code`):** Sử dụng định dạng mở rộng `99999-9999` thay vì chuỗi 5 chữ số thông thường để kiểm tra bộ lọc định dạng địa chỉ giao hàng.

---

## 4. Ví dụ nạp dữ liệu bằng `SharedArray` trong k6

Để tránh nhân bản toàn bộ file CSV vào RAM của từng Virtual User (VU) khi chạy tải cao (50–100 VUs), sử dụng `SharedArray` của k6 kết hợp thư viện `papaparse` trong tệp `k6/k6_load_test.js`:

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import papaparse from 'https://jslib.k6.io/papaparse/5.1.1/index.js';

// Nạp 1.000 bản ghi vào vùng nhớ dùng chung (chỉ đọc 1 lần duy nhất)
const customers = new SharedArray('synthetic_customers', function () {
  return papaparse.parse(open('../data/medusa_synthetic_customers_1k.csv'), {
    header: true,
    skipEmptyLines: true,
  }).data;
});

const BASE_URL = __ENV.BASE_URL || 'https://atqaa-medusa-store.onrender.com/store';

export default function () {
  // Phân phối xoay vòng bản ghi khách hàng cho từng VU và từng vòng lặp
  const customer = customers[(__VU + __ITER) % customers.length];

  const payload = JSON.stringify({
    email: customer.email,
  });

  const res = http.post(`${BASE_URL}/carts`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });

  check(res, {
    'POST /carts status is 200 or 201': (r) => r.status === 200 || r.status === 201,
  });

  sleep(1);
}
```