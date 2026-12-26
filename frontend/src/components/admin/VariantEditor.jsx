import { FiPlus, FiTrash2 } from 'react-icons/fi';
import { MAX_VARIANTS } from '../../utils/productVariants';

const emptyVariant = { ram: '', storage: '', color: '', price: '', oldPrice: '', stock: 0 };

// Table of a phone's versions (dung lượng × màu) with their own price and stock. With at least one
// version, the product's price and stock are computed from it when saving.
export default function VariantEditor({ value = [], onChange }) {
  const change = (index, key, next) => onChange(value.map((variant, at) => (at === index ? { ...variant, [key]: next } : variant)));
  const add = () => onChange([...value, { ...emptyVariant, ram: value.at(-1)?.ram || '', storage: value.at(-1)?.storage || '' }]);
  const remove = (index) => onChange(value.filter((_, at) => at !== index));

  return (
    <fieldset className="variant-editor full">
      <legend>Phiên bản (dung lượng, màu)</legend>
      <p className="variant-editor-hint">
        Mỗi phiên bản có giá và tồn kho riêng. Khi có phiên bản, giá bán hiển thị là giá thấp nhất và tồn kho là tổng các phiên bản.
        Để trống nếu sản phẩm chỉ có một loại.
      </p>
      {value.length > 0 && (
        <div className="table-responsive">
          <table className="variant-editor-table">
            <thead>
              <tr><th>RAM</th><th>Dung lượng</th><th>Màu</th><th>Giá bán *</th><th>Giá gốc</th><th>Tồn kho</th><th aria-label="Xoá" /></tr>
            </thead>
            <tbody>
              {value.map((variant, index) => (
                <tr key={variant.id || `new-${index}`}>
                  <td data-label="RAM"><input aria-label={`RAM phiên bản ${index + 1}`} value={variant.ram || ''} placeholder="12GB" onChange={(event) => change(index, 'ram', event.target.value)} /></td>
                  <td data-label="Dung lượng"><input aria-label={`Dung lượng phiên bản ${index + 1}`} value={variant.storage || ''} placeholder="256GB" onChange={(event) => change(index, 'storage', event.target.value)} /></td>
                  <td data-label="Màu"><input aria-label={`Màu phiên bản ${index + 1}`} value={variant.color || ''} placeholder="Đen" onChange={(event) => change(index, 'color', event.target.value)} /></td>
                  <td data-label="Giá bán *"><input aria-label={`Giá bán phiên bản ${index + 1}`} required type="number" min="1" value={variant.price} onChange={(event) => change(index, 'price', event.target.value)} /></td>
                  <td data-label="Giá gốc"><input aria-label={`Giá gốc phiên bản ${index + 1}`} type="number" min="0" value={variant.oldPrice || ''} onChange={(event) => change(index, 'oldPrice', event.target.value)} /></td>
                  <td data-label="Tồn kho"><input aria-label={`Tồn kho phiên bản ${index + 1}`} type="number" min="0" value={variant.stock} onChange={(event) => change(index, 'stock', event.target.value)} /></td>
                  <td><button type="button" className="variant-remove" aria-label={`Xoá phiên bản ${index + 1}`} onClick={() => remove(index)}><FiTrash2 /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button type="button" className="btn btn-light btn-sm" disabled={value.length >= MAX_VARIANTS} onClick={add}>
        <FiPlus /> Thêm phiên bản
      </button>
    </fieldset>
  );
}
