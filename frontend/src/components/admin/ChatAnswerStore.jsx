import { useEffect, useState } from 'react';
import { FiEye, FiSearch, FiTrash2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { chatApi } from '../../api/chatApi';
import RichText from '../chat/RichText';
import AccessibleDialog from '../common/AccessibleDialog';
import ConfirmModal from '../common/ConfirmModal';
import Pagination from '../common/Pagination';
import { formatDate } from '../../utils/formatCurrency';
import DataTable from './DataTable';

const PAGE_SIZE = 10;

// Gemini answers kept for questions customers ask again. Deleting one makes the next customer who
// asks it wait for Gemini once more; the new answer is then stored again.
export default function ChatAnswerStore() {
  const [answers, setAnswers] = useState({ items: [], total: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [reload, setReload] = useState(0);
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const timeout = setTimeout(() => {
      chatApi.getStoredAnswers({ page, limit: PAGE_SIZE, search: search.trim() || undefined })
        .then((data) => {
          if (active) setAnswers(data);
        })
        .catch((error) => toast.error(error.friendlyMessage || error.message));
    }, search ? 300 : 0);
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [page, search, reload]);

  const confirmDelete = async () => {
    setBusy(true);
    try {
      if (deleting === 'all') {
        const { deleted } = await chatApi.clearStoredAnswers();
        toast.success(`Đã xoá ${deleted} câu trả lời đã lưu`);
      } else {
        await chatApi.removeStoredAnswer(deleting.id);
        toast.success('Đã xoá câu trả lời đã lưu');
      }
      setDeleting(null);
      setPage(1);
      setReload((value) => value + 1);
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'question', label: 'Câu hỏi', render: (item) => <strong>{item.question}</strong> },
    { key: 'hits', label: 'Số lần dùng lại' },
    { key: 'updatedAt', label: 'Cập nhật', render: (item) => formatDate(item.updatedAt, true) },
    {
      key: 'actions',
      label: 'Thao tác',
      render: (item) => (
        <div className="table-actions">
          <button aria-label={`Xem câu trả lời ${item.question}`} onClick={() => setViewing(item)}><FiEye /></button>
          <button className="danger" aria-label={`Xoá câu trả lời ${item.question}`} onClick={() => setDeleting(item)}><FiTrash2 /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="admin-table-card chat-answer-store">
      <div className="admin-table-title">
        <div>
          <h2>Kho câu trả lời đã lưu</h2>
          <span>{answers.total} câu · khách hỏi lại đúng câu thì trả lời ngay, dữ liệu đổi thì tự cập nhật</span>
        </div>
        <div className="chat-answer-store-tools">
          <div className="admin-search">
            <FiSearch />
            <input
              maxLength={100}
              value={search}
              aria-label="Tìm câu hỏi đã lưu"
              placeholder="Tìm câu hỏi..."
              onChange={(event) => {
                setPage(1);
                setSearch(event.target.value);
              }}
            />
          </div>
          <button className="btn btn-light" disabled={!answers.total} onClick={() => setDeleting('all')}>Xoá tất cả</button>
        </div>
      </div>
      <DataTable columns={columns} rows={answers.items} emptyTitle="Chưa có câu trả lời nào được lưu" />
      <Pagination currentPage={page} totalPages={Math.ceil(answers.total / PAGE_SIZE)} onPageChange={setPage} />

      {viewing && (
        <AccessibleDialog open title="Câu trả lời đã lưu" className="order-detail-modal chat-transcript-modal" onClose={() => setViewing(null)}>
          <button className="icon-button modal-close" aria-label="Đóng câu trả lời" onClick={() => setViewing(null)}>×</button>
          <span className="eyebrow">Câu trả lời đã lưu · dùng lại {viewing.hits} lần</span>
          <h2>{viewing.question}</h2>
          <div className="chat-transcript">
            <div className="chat-message assistant"><div className="chat-bubble"><RichText text={viewing.reply} /></div></div>
          </div>
        </AccessibleDialog>
      )}

      <ConfirmModal
        open={Boolean(deleting)}
        title={deleting === 'all' ? 'Xoá toàn bộ kho câu trả lời?' : 'Xoá câu trả lời này?'}
        message="Lần tới có khách hỏi, chatbot sẽ hỏi lại Gemini rồi lưu câu trả lời mới."
        confirmText="Xoá"
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
