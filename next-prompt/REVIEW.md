# Review — Suggest next prompt, Pi Roam 1.11.0

## Kết quả và ranh giới

Đây là plugin riêng, chưa phát hành. Mã thật gọi model của conversation trong worker. Không sửa theme, manifest gốc, quy trình deploy hoặc Pi. Xem `README.md` về đường API, chi phí, quyền và cách chạy. Không đưa ảnh, trạng thái trình duyệt hoặc dữ liệu lab vào Git.

**Đã kiểm tra** trên Windows, Node 26.15.1, Pi Roam 1.11.0, Edge 159.0.4402.78 + Playwright Core. Không dùng credential thật cho model, không đo chất lượng dự đoán thực. Pi `TEST_MODEL_PROVIDER` chạy qua testServer + WebSocket; lab dùng compatible `openai-completions` trỏ vào HTTP/SSE giả lập trên loopback. Chỉ bản lab có thêm chốt chặn model khác `mock-local` khi bật. Không xác nhận khả năng hay điều khoản của từng tài khoản OpenAI, Anthropic, Google, Radius, OAuth, endpoint tùy chỉnh... Không tự chuyển model khi gặp lỗi. Usage có thể tính phí ngay cả khi hủy. Cache không đảm bảo; không có số token hoặc chi phí thật để báo cáo.

**Unit + integration:** 18/18 Node (bao gồm worker, quyền viewer, nhiều client và ghost) và 3/3 Pi page harness (gồm StrictMode, preference, unmount, model đổi và hủy RPC). Kiểm tra TypeScript và Biome. `plugin check next-prompt` chỉ cảnh báo tên `next-prompt` chuyển thành `next_prompt` trong tên tool, plugin không cung cấp tool. `plugin check` không thay cho thử nạp thật: ban đầu loader lab từ chối `import()` nên đã đổi thành import tĩnh.

**Browser E2E:** 24 kịch bản riêng trong `shots/next/e2e-*.json`, xem `scripts/next-lab/README.md`. Có gửi/nhận thật trong project lab, không phải JSDOM. Kiểm tra Tab, Escape, nhập/dán, gợi ý dài, IME qua CDP, ArrowUp, `/` và `@`, reload và khôi phục draft, chạm và Space, 429, HTTP lỗi, chờ quá lâu, gõ khi đang dự đoán, Stop/lỗi, nhiều tab, đổi phiên, Chat + Files, hàng đợi và tệp. Lần đầu assertion attachment sai vì Pi hiện tên chip trong editor; lần sau xác nhận đúng filename được giữ và ghost biến mất. Không coi việc nhập `@` là kiểm chứng toàn bộ vòng đời mention. Provider timeout 15 s đã bị hủy sau khoảng 4 s, không chứng minh chính xác bộ đếm 10 s ở E2E; có test riêng cho deadline. Đã cài, bật/tắt preference và gỡ plugin khỏi lab; không kiểm chứng đầy đủ bật/tắt plugin qua quản trị khi đang chạy.

**Kiểm tra riêng giao diện** `node scripts/next-stress.mjs`: Edge fixture có CSS Inkwell và module ghost thật, không phải Pi E2E. 672 chu kỳ tạo, dismiss và tháo qua 21 palette × 2 scheme × 80/140% × 12/18 px × 4 kích thước/DPR. Tối thiểu 5,406:1 trên nền đặc. Mỗi fixture sau GC vẫn 37 nodes và 26 listeners, không thay đổi so với trước. Không suy diễn sang mọi nền trong suốt.

## Ảnh và dữ liệu cục bộ (tính từ gốc repo)

- `shots/next/compare-1360-dark-detail.png` và `shots/next/compare-390-light.png`: bên trái baseline, phải có ghost. Thay chiều rộng bằng 320, 390, 430, 768, 1024, 1360, 1920; đổi `dark`/`light`, thêm `-detail` để xem crop. Cao 820 CSS px. Hai phía cùng prompt và phản hồi giả, thời gian/metadata khác nhau. 1360 chụp trước khi cài. Các kích thước khác được chụp lại khi đã gỡ plugin vì lần đầu CDP không thay đổi đúng kích thước ảnh xuất. Kịch bản mới kiểm tra PNG, không resize ảnh để giả lập viewport.
- `shots/next/compare-accepted-detail.png`, `shots/next/compare-dismissed-detail.png`, `shots/next/compare-typing-detail.png`, `shots/next/compare-long-detail.png`, `shots/next/compare-panes.png`, `shots/next/compare-setting.png`, `shots/next/tap.png`. Ảnh setting cắt bỏ thanh tài khoản. `shots/next/compare-caret.png`: hai frame `caret: initial`, chênh lệch đúng một vùng rộng 1 px, cao 17 px. Không có vạch nhấn.
- `shots/next/summary.json` do `node scripts/next-report.mjs` tổng hợp từ `bench-*.json`, `turns-*.json`, `background-*.jsonl`, `e2e-*.json`; `shots/next/stress.json` đo riêng. Không chia sẻ thư mục lab, URL phiên hay file đăng nhập.

## Benchmark

A = Inkwell, B = thêm plugin OFF, C = ON. Thứ tự A/B/C/C/B/A. `node scripts/next-bench.mjs A` (đổi ký tự theo pha), lượt ngược thêm `--no-probe` để không gọi CDP getDetachedDomNodes. Cùng Edge, dark, 1360×820, DPR 1, cùng hai phiên 48 mục cho scroll/switch. Mỗi lượt bỏ một cặp warm-up, đo bốn context mới và reload, bỏ hai switch đầu, lấy 20 switch; thời gian đến khi thấy editor, không phải khởi động process Pi. `turns` dùng các phiên riêng cùng nội dung, 1 warm-up + 6 mẫu/lượt. Đo x/y/Tab đến DOM mutation chứ không phải thời gian đến frame hiển thị. Mock cố ý chờ ~150 ms; không phải network/model latency ngoài đời. Các giá trị dưới đây là median (min–max); chỉ ghi p95 nếu n ≥ 20. Đơn vị ms trừ khi ghi khác. Dấu — không áp dụng hoặc thiếu dữ liệu.

| Chỉ số | A | B | C |
|---|---|---|---|
| Cold ready | 2506.95 (1851.5–2913.9) | 2443.9 (1754.3–2831.3) | 2830.95 (2546.7–3300.6) |
| Warm ready | 1421.95 (1170.7–1857.1) | 1411.2 (1096.4–1837.7) | 1714.65 (1538.3–1981.8) |
| Cold style | 263.2 (184.195–310.133) | 228.148 (198.693–320.375) | 307.053 (253.137–347.106) |
| Cold layout | 66.974 (55.143–88.017) | 66.439 (49.732–89.278) | 81.841 (70.294–85.432) |
| Startup CLS | 0.052 (0.052–0.052) | 0.052 (0.052–0.052) | 0.052 (0.052–0.052) |
| Cold HTTP requests | 56 (53–56) | 57 (55–57) | 56.5 (54–58) |
| Decoded JS (B) | 9259433 (9077114–9263496) | 9332890 (9148716–9335992) | 9329788 (9150288–9331475) |
| Switch | 198.75 (158.5–278.3) p95 259.1 | 217.2 (168–367.4) p95 252.7 | 240.55 (185.5–317.3) p95 293.9 |
| Scroll frame | 16.7 (0.3–92) p95 21.3 | 16.7 (0.2–58.9) p95 17.2 | 16.7 (0.3–66.8) p95 18.9 |
| Idle task % | 0.229 (0.193–0.265) | 3.002 (1.307–4.696) | 9.397 (8.347–10.447) |
| Hidden task % | 0.059 (0.029–3.074) | 0.036 (0.018–0.296) | 0.741 (0.034–23.639) |
| First character | 2.05 (1–3) | 1.95 (0.9–4.6) | 1.85 (0.8–2.9) |
| Second character | 1.45 (0.8–4.5) | 1.7 (0.7–9.7) | 1.6 (0.8–2.5) |
| Streaming task | 540.371 (361.906–623.278) | 602.795 (279.471–816.766) | 476.478 (353.219–673.782) |
| Streaming script | 89.774 (65.004–109.669) | 98.377 (51.612–124.163) | 83.825 (53.651–113.884) |
| Streaming style | 250.391 (176.551–322.949) | 271.794 (129.114–389.639) | 216.099 (173.928–330.559) |
| Streaming layout | 13.1 (9.455–14.893) | 14.423 (7.423–17.844) | 13.527 (9.053–16.011) |
| Tab → draft | — | — | 9.6 (3.8–15.6) |
| Mock HTTP | — | — | 158 (150–163) |
| HTTP end → ghost | — | — | 15.5 (11–52) |
| Idle UI → ghost | — | — | 290.5 (247–362) |
| Δ composer height (px) | — | — | 0 (0–0) |

**Diễn giải:** 8 cold + 8 warm, 40 switch và 12 lượt có đo thao tác mỗi trạng thái. Không ghi nhận prediction do gõ phím. Trong các profile đầy đủ (tính cả 2 warm-up/pha), số prediction theo lượt là 0/14, 0/14, 14/14. Mỗi lượt C tối đa một request, không cấp tool. Tab dưới 16 ms ở cả 12 mẫu; không khẳng định p95 với n này. Không đo thời gian tới pixel. Không thấy draft/Send thay đổi khi chưa accept, ghost lạc phiên, tự gửi hoặc chiều cao tăng trong các trường hợp kiểm tra. CLS startup toàn trang không phải CLS riêng của ghost. JS là tổng decoded resource JS quan sát được, không phải riêng bundle plugin. Không dùng số request trang để suy ra request model.

**Bộ nhớ sau GC:** lượt không dùng probe, từ sau switch 4 tới sau switch 22 (heap MB thập phân / node / listener): A 52,88 → 54,56 / 2774 → 2780 / 2638 → 2636; B 52,47 → 54,16 / 2742 → 2748 / 2635 → 2634; C 51,05 → 52,89 / 2654 → 2660 / 2634 → 2629. Lượt có probe `DOM.getDetachedDomNodes`: cả ba tăng 2 → 13 detached roots, node/listener cao hơn rõ rệt; phép đo có thể giữ chính tham chiếu đang đo. Không đủ chứng minh không leak. Không chạy soak 60 phút.

**Inconclusive về regression:** Có tín hiệu bất lợi ở C (startup, switch, idle CPU), không thể quy nguyên nhân cho plugin hay khẳng định không regression. Idle task là tỷ lệ thời gian main thread bận, hai cửa sổ khoảng 3 s ngay sau scroll. Background là ba khoảng ngắn có xác minh hidden bằng biến thể `scripts/bench-background.mjs` tại `shots/next/background.mjs` mở trực tiếp phiên thử (lần đầu tìm tên trên sidebar bị timeout); C có một spike 23,639%. Không tương đương CPU hệ thống. Không có polling trong module. Nên chạy lại trong lab độc quyền, thư mục theme cố định và không có tải khác trước khi cân nhắc phát hành.

- Lab chạy sẵn và được sử dụng đồng thời; có thay đổi theme ở lab (chip/file và pane), một lần lab dừng và chạy lại bên ngoài thử nghiệm trước lượt A ngược. Không ghi đè, dừng hay restart instance đó. Dataset hai phiên dài cố định nhưng sidebar có thêm phiên thử. B lượt đầu trước bản gia cố kiểm tra model, lượt sau đã có; thêm kiểm tra `usePaneShown` và xử lý RPC lỗi sau các profile C, đã kiểm tra lại actions, extra và races. Không coi đây là đo cùng một binary ở mọi lượt.
- `summary.json` liệt kê file không đủ mẫu: hai lượt thử A chưa xác định được link chuyển phiên, một warm-up C tới ghost 922 ms vượt thời điểm đọc 750 ms. Đã đổi cách tìm link và chờ điều kiện. Có một lần chờ trạng thái bận hết hạn trước khi ghi được mẫu và một lần tạo phiên mới không có ghost. Ticket cần page đã subscribe khi worker dispatch và quan sát được chuyển trạng thái; chủ động bỏ qua hơn là dự đoán hồi tố.
- **Hồi quy:** `d35c702` lần đầu 175/175 unit, 95/96 page (unbound request-inbox); bản tách `git archive` chạy lại 175/175 và 96/96, chạm timeout ở phần UI; `verify:ui` riêng đạt. Lần kiểm tra đầu sau thêm thư mục độc lập, 2 build tests coi nó là mã của Inkwell. `test/build.test.mjs` giờ tách đúng phạm vi và kiểm tra theme không copy/import plugin. Cuối cùng `npm run verify:full` đạt 176/176, 96/96, 48.678 cặp contrast, 28 tab, spacing 320/390/1024. Xem `shots/next-check/final2.log`. Không chỉnh `scripts/lab.mjs` hoặc manifest Inkwell.
- **Chưa kiểm chứng:** ngoài Inkwell trên Pi nguyên bản, provider thương mại, chi phí và cache thật, chất lượng đa ngôn ngữ với model thật, hai thiết bị vật lý, bàn phím Telex/VNI hệ điều hành, screen reader, forced colors, RTL, zoom trình duyệt thật, contrast mọi mức glass, footer khi mở bàn phím ảo thật. Không chạy nguyên bộ `test:visual`, `bench:*`, `report` của theme trên phiên cũ; thay bằng fixture riêng và script nêu trên. Không mang dữ liệu lab sang production. Preference đã OFF và gỡ bản lab, còn project thử để kiểm tra lại.
- **Cập nhật HEAD:** trong lúc làm việc, `main` được cập nhật bên ngoài phiên này từ `d35c702` qua `f86995b`, `6de7ae5` đến `47a787e`. Không sửa hay hoàn tác các thay đổi đó. Chạy lại `npm run verify:full` tại `47a787e` cùng các thay đổi chưa commit của Next Prompt: 180/180 unit, 97/97 page, 48.678 contrast, sidebar và 28 tab đạt, log `shots/next-check/head-47a787e.log`. Không đổi nhãn benchmark thành kết quả của riêng HEAD mới.
