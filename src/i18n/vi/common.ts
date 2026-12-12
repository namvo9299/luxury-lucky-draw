import type { TranslationOf } from '../translate'
import type en from '../en/common'

export default {
  appName: 'Luxury Lucky Draw',
  save: 'Lưu',
  cancel: 'Hủy',
  delete: 'Xóa',
  edit: 'Sửa',
  add: 'Thêm',
  confirm: 'Xác nhận',
  close: 'Đóng',
  search: 'Tìm kiếm',
  all: 'Tất cả',
  export: 'Xuất',
  import: 'Nhập',
  back: 'Quay lại',
  next: 'Tiếp theo',
  yes: 'Có',
  no: 'Không',
  loading: 'Đang tải…',
  required: 'Bắt buộc',
  actions: 'Thao tác',
  details: 'Chi tiết',
  none: 'Không có',
  typeToConfirm: 'Nhập {text} để xác nhận',
  comingSoonTitle: 'Sắp ra mắt',
  comingSoonBody: 'Mục này đang được chuẩn bị cho buổi lễ.',
  changedInOtherWindow:
    'Sự kiện vừa được thay đổi ở một cửa sổ khác. Dữ liệu mới nhất đã được tải; vui lòng thực hiện lại thay đổi vừa rồi.',
  storageRecoveryTitle: 'Không đọc được dữ liệu đã lưu',
  storageRecoveryBody:
    'Dữ liệu lưu trong trình duyệt này bị hỏng hoặc được tạo bởi phiên bản mới hơn của ứng dụng. Dữ liệu chưa bị thay đổi. Hãy tải về để giữ bản sao, sau đó bắt đầu lại hoặc khôi phục bản sao lưu trong Cài đặt.',
  storageRecoveryDownload: 'Tải dữ liệu gốc',
  storageRecoveryStartFresh: 'Bắt đầu lại',
} satisfies TranslationOf<typeof en>
