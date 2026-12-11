import { formatCurrency } from '../../utils/formatCurrency';
import { colorOptions, memoryOf, memoryOptions } from '../../utils/productVariants';

// Picks a phone version: first the memory (dung lượng), then the colour available for it.
export default function VariantPicker({ product, value, onChange }) {
  const memories = memoryOptions(product);
  const currentMemory = value ? memoryOf(value) : memories[0];
  const colors = colorOptions(product, currentMemory);
  const versionsOf = (memory) => product.variants.filter((variant) => memoryOf(variant) === memory);

  const pickMemory = (memory) => {
    const options = versionsOf(memory);
    const sameColor = options.find((variant) => variant.color === value?.color && variant.stock > 0);
    onChange(sameColor || options.find((variant) => variant.stock > 0) || options[0]);
  };
  const pickColor = (color) => {
    const match = product.variants.find((variant) => memoryOf(variant) === currentMemory && variant.color === color);
    if (match) onChange(match);
  };

  return (
    <div className="variant-picker">
      {memories.length > 0 && (
        <fieldset>
          <legend>Phiên bản</legend>
          <div className="variant-options">
            {memories.map((memory) => {
              const options = versionsOf(memory);
              const lowest = Math.min(...options.map((variant) => variant.price));
              const soldOut = options.every((variant) => variant.stock <= 0);
              return (
                <button
                  type="button"
                  key={memory}
                  className={`variant-option${memory === currentMemory ? ' active' : ''}${soldOut ? ' sold-out' : ''}`}
                  aria-pressed={memory === currentMemory}
                  onClick={() => pickMemory(memory)}
                >
                  <strong>{memory}</strong>
                  <small>{soldOut ? 'Hết hàng' : formatCurrency(lowest)}</small>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      {colors.length > 0 && (
        <fieldset>
          <legend>Màu sắc{value?.color ? `: ${value.color}` : ''}</legend>
          <div className="variant-options">
            {colors.map((color) => {
              const match = product.variants.find((variant) => memoryOf(variant) === currentMemory && variant.color === color);
              const soldOut = !match || match.stock <= 0;
              return (
                <button
                  type="button"
                  key={color}
                  className={`variant-option is-color${value?.color === color ? ' active' : ''}${soldOut ? ' sold-out' : ''}`}
                  aria-pressed={value?.color === color}
                  onClick={() => pickColor(color)}
                >
                  <strong>{color}</strong>
                  <small>{soldOut ? 'Hết hàng' : formatCurrency(match.price)}</small>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
    </div>
  );
}
