import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { QueryWrapper } from '../../support/test-utils';
import ProductDetailFallback from '@/app/(storefront)/[store]/products/[identifier]/ProductDetailFallback';
import { useAddCartItemMutation, useBuyNowCheckout, useCartQuery } from "@/features/cart/queries";
import { useProductQuery } from "@/features/catalog/queries";

const { pushMock, mutateAsyncMock, buyNowMock, tenantInfoMock, apiGetMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  mutateAsyncMock: vi.fn(async () => undefined),
  buyNowMock: vi.fn(),
  tenantInfoMock: vi.fn(),
  apiGetMock: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  default: { get: apiGetMock },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/components/storefront/StoreHeader', () => ({ default: () => null }));
vi.mock('@/components/storefront/CartDrawer', () => ({ default: () => null }));
vi.mock('@/components/storefront/ProductReviews', () => ({
  ProductReviews: () => <div data-testid="product-reviews" />,
}));
vi.mock('@/components/storefront/ProductCard', () => ({
  default: ({ product, showPrice }: { product: { name: string }; showPrice?: boolean }) => (
    <div data-testid="related-card" data-show-price={String(showPrice)}>
      {product.name}
    </div>
  ),
}));

vi.mock("@/features/catalog/queries", () => ({
  useProductQuery: vi.fn(),
  useTenantInfoQuery: (enabled?: boolean) => tenantInfoMock(enabled)
}));
vi.mock("@/features/cart/queries", () => ({
  useCartQuery: vi.fn(),
  useAddCartItemMutation: vi.fn(),
  useBuyNowCheckout: vi.fn()
}));

type Variant = {
  id: number;
  sku: string;
  price: number;
  stock_quantity: number;
  options_summary: Record<string, string> | null;
};

const variants: Variant[] = [
  {
    id: 11,
    sku: 'TEST-256-WHITE',
    price: 1000000,
    stock_quantity: 10,
    options_summary: { 'Dung lượng': '256 GB', 'Màu sắc': 'Trắng' },
  },
  {
    id: 12,
    sku: 'TEST-256-BLACK',
    price: 1100000,
    stock_quantity: 10,
    options_summary: { 'Dung lượng': '256 GB', 'Màu sắc': 'Đen' },
  },
  {
    id: 13,
    sku: 'TEST-512-WHITE',
    price: 1200000,
    stock_quantity: 10,
    options_summary: { 'Dung lượng': '512 GB', 'Màu sắc': 'Trắng' },
  },
];

const buildProduct = (items: Variant[]) => ({
  id: 1,
  name: 'Test phone',
  slug: 'test-phone',
  base_price: 1000000,
  thumbnail: { media: { url: '/test.jpg' } },
  variants: items,
});

const renderPageWithProduct = async (product: Record<string, unknown>) => {
  (useProductQuery as Mock).mockReturnValue({
    data: { data: product },
    isLoading: false,
  });
  (useCartQuery as Mock).mockReturnValue({ data: { data: { items: [] } } });
  (useAddCartItemMutation as Mock).mockReturnValue({
    isPending: false,
    mutateAsync: mutateAsyncMock,
  });
  (useBuyNowCheckout as Mock).mockReturnValue(buyNowMock);

  let result: ReturnType<typeof render> | undefined;
  await act(async () => {
    result = render(
      <QueryWrapper>
        <ProductDetailFallback identifier="test-phone" />
      </QueryWrapper>,
    );
  });
  return result as ReturnType<typeof render>;
};

const renderPage = async (items: Variant[]) =>
  renderPageWithProduct(buildProduct(items) as unknown as Record<string, unknown>);

const byRole = (name: string) => screen.getByRole('button', { name });

describe('ProductDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tenantInfoMock.mockReset();
    tenantInfoMock.mockReturnValue({
      data: { data: { status: 'active', open_for_sales: true, notice: null } },
    });
    apiGetMock.mockReset();
    apiGetMock.mockResolvedValue({ data: { data: [] } });
  });

  afterEach(() => {
    cleanup();
  });

  it("blocks new purchases when plan is closed without labeling in-stock product sold out", async () => {
    tenantInfoMock.mockReturnValue({ data:{ data:{ status:"active", open_for_sales:false, notice:{code:"subscription_required",message:"Cửa hàng tạm ngừng nhận đơn mới."} } } });
    await renderPage(variants);
    const addButton = await screen.findByRole("button", {name:"Thêm vào giỏ"});
    const buyButton = screen.getByRole("button", {name:"Mua ngay"});
    expect(addButton).toHaveProperty("disabled", true);
    expect(buyButton).toHaveProperty("disabled", true);
    expect(screen.getByText("Cửa hàng tạm ngừng nhận đơn mới.")).toBeTruthy();
    fireEvent.click(addButton);
    fireEvent.click(buyButton);
    expect(mutateAsyncMock).not.toHaveBeenCalled();
    expect(buyNowMock).not.toHaveBeenCalled();
  });

  it('chọn tổ hợp hợp lệ và chỉ thêm vào giỏ một lần', async () => {
    await renderPage(variants);
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    fireEvent.click(byRole('Đen'));
    expect(byRole('512 GB')).toHaveProperty('disabled', false);
    expect(byRole('512 GB').title).toBe('Có phiên bản khác');

    fireEvent.click(byRole('Thêm vào giỏ'));
    expect(mutateAsyncMock).toHaveBeenCalledTimes(1);
    expect(mutateAsyncMock).toHaveBeenCalledWith(expect.objectContaining({ variant_id: 12 }));

    fireEvent.click(byRole('512 GB'));
    expect(byRole('Trắng').getAttribute('aria-pressed')).toBe('true');
    expect(byRole('Đen')).toHaveProperty('disabled', false);
    expect(byRole('Mua ngay')).toHaveProperty('disabled', false);

    fireEvent.click(byRole('Thêm vào giỏ'));
    expect(mutateAsyncMock).toHaveBeenCalledTimes(2);
    expect(mutateAsyncMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ variant_id: 13 }),
    );
  });

  it('yêu cầu chọn đúng tổ hợp trước khi thêm vào giỏ', async () => {
    await renderPage(variants.slice(1));
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    const clearButtons = screen.getAllByRole('button', { name: 'Bỏ lựa chọn' });
    fireEvent.click(clearButtons[0] as HTMLElement);
    expect(byRole('Thêm vào giỏ')).toHaveProperty('disabled', true);
    expect(byRole('Mua ngay')).toHaveProperty('disabled', true);

    fireEvent.click(byRole('512 GB'));
    fireEvent.click(byRole('Trắng'));
    expect(byRole('Thêm vào giỏ')).toHaveProperty('disabled', false);

    fireEvent.click(byRole('Thêm vào giỏ'));
    expect(mutateAsyncMock).toHaveBeenCalledTimes(1);
    expect(mutateAsyncMock).toHaveBeenCalledWith(expect.objectContaining({ variant_id: 13 }));
  });

  it('chọn biến thể theo SKU khi không có thuộc tính và cập nhật giá, ảnh, tồn, giỏ hàng', async () => {
    const skuVariants: Variant[] = [
      { id: 31, sku: 'SKU-A', price: 100000, stock_quantity: 4, options_summary: {} },
      { id: 32, sku: 'SKU-B', price: 120000, stock_quantity: 0, options_summary: null },
      { id: 33, sku: 'SKU-C', price: 150000, stock_quantity: 7, options_summary: {} },
    ];
    const product = {
      ...buildProduct(skuVariants),
      images: [
        { variant_id: 31, media: { url: '/variant-a.jpg' } },
        { variant_id: 33, media: { url: '/variant-c.jpg' } },
      ],
    };

    const { container } = await renderPageWithProduct(
      product as unknown as Record<string, unknown>,
    );
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    expect(byRole('SKU-A')).toBeTruthy();
    expect(byRole('SKU-B')).toBeTruthy();
    expect(byRole('SKU-C')).toBeTruthy();
    expect(screen.getByText(/100\.000/)).toBeTruthy();
    expect(screen.getByText('Còn hàng (4 sản phẩm)')).toBeTruthy();
    expect(container.querySelector('img')?.getAttribute('src')).toContain('variant-a');

    fireEvent.click(byRole('SKU-C'));

    expect(screen.getByText(/150\.000/)).toBeTruthy();
    expect(screen.getByText('Còn hàng (7 sản phẩm)')).toBeTruthy();
    expect(container.querySelector('img')?.getAttribute('src')).toContain('variant-c');

    fireEvent.click(byRole('Thêm vào giỏ'));
    expect(mutateAsyncMock).toHaveBeenCalledWith(
      expect.objectContaining({
        variant_id: 33,
        variant: expect.objectContaining({
          sku: 'SKU-C',
          price: 150000,
          stock_quantity: 7,
        }),
      }),
    );

    const soldOutSku = byRole('SKU-B');
    expect(soldOutSku).toHaveProperty('disabled', true);
    expect(soldOutSku.title).toBe('Hết hàng');
    expect(soldOutSku.textContent?.trim()).toBe('SKU-B');
    expect(soldOutSku.querySelector('.line-through')?.textContent).toBe('SKU-B');
    fireEvent.click(soldOutSku);
    expect(byRole('SKU-C').getAttribute('aria-pressed')).toBe('true');
  });

  it('không thêm vào giỏ hoặc mua ngay khi cửa hàng tạm dừng', async () => {
    tenantInfoMock.mockReturnValue({
      data: { data: { status: 'suspended', open_for_sales: false, notice: null } },
    });

    await renderPage(variants);
    const addButton = await screen.findByRole('button', { name: 'Thêm vào giỏ' });
    const buyButton = screen.getByRole('button', { name: 'Mua ngay' });

    expect(addButton).toHaveProperty('disabled', true);
    expect(buyButton).toHaveProperty('disabled', true);

    fireEvent.click(addButton);
    fireEvent.click(buyButton);

    expect(mutateAsyncMock).not.toHaveBeenCalled();
    expect(buyNowMock).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('shows an unavailable variant as out of stock and blocks purchase', async () => {
    await renderPage([
      {
        id: 21,
        sku: 'OUT-OF-STOCK',
        price: 1000000,
        stock_quantity: 0,
        options_summary: {},
      },
    ]);
    const addButton = await screen.findByRole('button', { name: 'Thêm vào giỏ' });
    const buyButton = screen.getByRole('button', { name: 'Mua ngay' });

    expect(screen.getByText('Tạm hết hàng')).toBeTruthy();
    expect(addButton).toHaveProperty('disabled', true);
    expect(buyButton).toHaveProperty('disabled', true);

    fireEvent.click(addButton);
    fireEvent.click(buyButton);

    expect(mutateAsyncMock).not.toHaveBeenCalled();
    expect(buyNowMock).not.toHaveBeenCalled();
  });

  it('uses tenant palette tokens for product detail surfaces, actions and links', async () => {
    const product = {
      ...buildProduct(variants),
      brand: 'Test Brand',
      category: { id: 7, name: 'Điện thoại', slug: 'dien-thoai' },
      description: 'Mô tả chi tiết',
      specs: { 'Bảo hành': '12 tháng' },
      images: [{ media: { url: '/test-2.jpg' } }],
    };
    const { container } = await renderPageWithProduct(product);
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    const html = container.innerHTML;
    expect(html).not.toMatch(/\b(?:slate|gray|zinc|neutral|blue)-\d+/);
    expect(html).not.toMatch(/\b(?:bg-white|text-white|bg-black|text-black)\b/);
    expect(container.querySelector('.sf-canvas')).toBeTruthy();

    const brand = screen.getByText('Test Brand');
    expect(brand.className).toContain('bg-tenant-primary');
    expect(brand.className).toContain('text-tenant-primary-foreground');

    const homeLink = screen.getByRole('link', { name: /Trang chủ/ });
    expect(homeLink.className).toContain('hover:text-tenant-foreground');
    expect(homeLink.className).toContain('hover:underline');
    expect(homeLink.className).not.toContain('hover:text-tenant-primary');

    const addButton = byRole('Thêm vào giỏ');
    expect(addButton.className).toContain('bg-tenant-primary/10');
    expect(addButton.className).toContain('text-tenant-foreground');
    expect(addButton.className).not.toContain('text-tenant-primary');

    const buyButton = byRole('Mua ngay');
    expect(buyButton.className).toContain('bg-tenant-primary');
    expect(buyButton.className).toContain('text-tenant-primary-foreground');

    const stock = container.querySelector('.bg-emerald-50');
    expect(stock?.className).toContain('text-emerald-700');

    expect(container.querySelector('.prose')?.className).toContain('sf-muted');
    expect(screen.getByText('Bảo hành:').className).toContain('sf-muted');
  });

  it('keeps loading and not-found states on tenant tokens with readable status backing', async () => {
    (useProductQuery as Mock).mockReturnValue({ data: undefined, isLoading: true });
    (useCartQuery as Mock).mockReturnValue({ data: { data: { items: [] } } });
    (useAddCartItemMutation as Mock).mockReturnValue({
      isPending: false,
      mutateAsync: mutateAsyncMock,
    });
    (useBuyNowCheckout as Mock).mockReturnValue(buyNowMock);

    const loading = render(
      <QueryWrapper>
        <ProductDetailFallback identifier="test-phone" />
      </QueryWrapper>,
    );
    const spinner = loading.container.querySelector('.animate-spin');
    expect(spinner?.getAttribute('class')).toContain('text-tenant-foreground');
    expect(loading.container.innerHTML).not.toMatch(/\b(?:slate|gray|zinc|neutral|blue)-\d+/);
    loading.unmount();

    (useProductQuery as Mock).mockReturnValue({ data: { data: null }, isLoading: false });
    const empty = render(
      <QueryWrapper>
        <ProductDetailFallback identifier="test-phone" />
      </QueryWrapper>,
    );
    expect(empty.container.innerHTML).not.toMatch(/\b(?:slate|gray|zinc|neutral|blue)-\d+/);
    expect(screen.getByText(/Sản phẩm có thể đã bị xóa/).className).toContain('sf-muted');
    expect(empty.container.querySelector('.bg-rose-50')?.getAttribute('class')).toContain(
      'text-rose-600',
    );
    const backLink = screen.getByRole('link', { name: 'Quay lại cửa hàng' });
    expect(backLink.className).toContain('bg-tenant-primary');
    expect(backLink.className).toContain('text-tenant-primary-foreground');
  });

  it('uses mobile text sizes and touch targets on the fallback product page', async () => {
    const product = {
      ...buildProduct(variants),
      brand: 'Test Brand',
      category: { id: 7, name: 'Điện thoại', slug: 'dien-thoai' },
      description: 'Mô tả chi tiết',
      specs: { 'Bảo hành': '12 tháng' },
      images: [{ media: { url: '/test-2.jpg' } }],
    };
    const { container } = await renderPageWithProduct(product);
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.className).toContain('text-2xl');
    expect(heading.className).toContain('max-sm:break-words');

    const price = screen.getByText(/1\.000\.000/);
    expect(price.className).toContain('text-3xl');
    expect(price.className).toContain('max-sm:leading-tight');

    const option = byRole('Đen');
    expect(option.className).toContain('max-sm:min-h-12');
    expect(option.className).toContain('max-sm:min-w-12');
    expect(option.className).toContain('max-sm:text-base');
    expect(byRole('Bỏ lựa chọn').className).toContain('max-sm:min-h-11');

    const quantityButtons = screen
      .getAllByRole('button')
      .filter((button) => button.textContent === '-' || button.textContent === '+');
    expect(quantityButtons).toHaveLength(2);
    expect(quantityButtons[0]?.className).toContain('max-sm:h-12');
    expect(quantityButtons[0]?.className).toContain('max-sm:w-12');
    expect(quantityButtons[1]?.className).toContain('max-sm:h-12');
    expect(quantityButtons[1]?.className).toContain('max-sm:w-12');

    const addButton = byRole('Thêm vào giỏ');
    const buyButton = byRole('Mua ngay');
    expect(addButton.className).toContain('max-sm:min-h-14');
    expect(buyButton.className).toContain('max-sm:min-h-14');
    expect(addButton.className).toContain('max-sm:text-base');
    expect(buyButton.className).toContain('max-sm:text-base');

    expect(screen.getByText('Giao toàn quốc').parentElement?.parentElement?.className).toContain(
      'max-sm:text-sm',
    );
    expect(container.querySelector('.divide-y')?.className).toContain('max-sm:text-sm');

    fireEvent.click(byRole('Bỏ lựa chọn'));
    const placeholder = screen.getByText('Chọn phiên bản để xem giá');
    expect(placeholder.className).toContain('text-3xl');
    expect(placeholder.className).toContain('max-sm:text-base');
  });

  it('shows every unconfigured SKU and keeps price, image, stock, quantity and cart on the selected variant', async () => {
    buyNowMock.mockReturnValue('buy-session');
    const product = {
      ...buildProduct([] as Variant[]),
      name: 'Áo SKU',
      slug: 'ao-sku',
      base_price: 100000,
      thumbnail: { media: { url: '/main.jpg' } },
      images: [
        { variant_id: null, media: { url: '/general.jpg' } },
        { variant_id: 32, media: { url: '/variant-32.jpg' } },
        { variant_id: 33, media: { url: '/variant-33.jpg' } },
      ],
      variants: [
        { id: 31, sku: 'AO-BLACK', price: 100000, stock_quantity: 5, options_summary: null, attribute_values: [] },
        { id: 32, sku: 'AO-WHITE', price: 130000, stock_quantity: 2, options_summary: {}, attribute_values: [] },
        { id: 33, sku: 'AO-NAVY', price: 150000, stock_quantity: 0, options_summary: null, attribute_values: [] },
        { id: 34, sku: 'AO-GREY', price: 170000, stock_quantity: 3, options_summary: {}, attribute_values: [] },
      ],
    };

    const { container } = await renderPageWithProduct(product as unknown as Record<string, unknown>);
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    expect(byRole('AO-BLACK')).toBeTruthy();
    expect(byRole('AO-WHITE')).toBeTruthy();
    expect(byRole('AO-NAVY')).toBeTruthy();
    expect(byRole('AO-GREY')).toBeTruthy();
    expect(screen.getByText(/100\.000/)).toBeTruthy();
    expect(screen.getByText(/Còn hàng \(5 sản phẩm\)/)).toBeTruthy();
    expect(container.querySelector('img[alt="Áo SKU"]')?.getAttribute('src')).toContain('main.jpg');

    const increase = screen.getAllByRole('button').find((button) => button.textContent === '+');
    for (let index = 0; index < 4; index += 1) fireEvent.click(increase as HTMLElement);
    const quantityValue = () => screen.getByText('Số lượng:').parentElement?.querySelector('span');
    expect(quantityValue()?.textContent).toBe('5');

    fireEvent.click(byRole('AO-WHITE'));
    expect(screen.getByText(/130\.000/)).toBeTruthy();
    expect(screen.getByText(/Còn hàng \(2 sản phẩm\)/)).toBeTruthy();
    expect(quantityValue()?.textContent).toBe('2');
    expect(container.querySelector('img[alt="Áo SKU"]')?.getAttribute('src')).toContain('variant-32');

    fireEvent.click(byRole('Thêm vào giỏ'));
    await waitFor(() =>
      expect(mutateAsyncMock).toHaveBeenCalledWith(
        expect.objectContaining({
          variant_id: 32,
          quantity: 2,
          variant: expect.objectContaining({ sku: 'AO-WHITE', price: 130000, stock_quantity: 2 }),
        }),
      ),
    );

    fireEvent.click(byRole('Mua ngay'));
    expect(buyNowMock).toHaveBeenCalledWith(
      expect.objectContaining({ variant_id: 32, quantity: 2 }),
      expect.any(Object),
    );
    expect(pushMock).toHaveBeenCalledWith('/checkout?buy_session=buy-session');

    fireEvent.click(byRole('AO-GREY'));
    expect(container.querySelector('img[alt="Áo SKU"]')?.getAttribute('src')).toContain('main.jpg');

    const navy = byRole('AO-NAVY');
    expect(navy).toHaveProperty('disabled', true);
    expect(navy.title).toBe('Hết hàng');
    expect(navy.textContent?.trim()).toBe('AO-NAVY');
    expect(navy.querySelector('.line-through')?.textContent).toBe('AO-NAVY');
    fireEvent.click(navy);
    expect(byRole('AO-GREY').getAttribute('aria-pressed')).toBe('true');
  });

  it('renders semantic related products below reviews and hides the section when empty', async () => {
    apiGetMock.mockImplementation(async (url: string) => {
      if (url === '/products/test-phone/related') {
        return {
          data: {
            data: [
              buildProduct(variants),
              { id: 2, name: 'Phụ kiện A', slug: 'phu-kien-a', base_price: 100000 },
              { id: 2, name: 'Phụ kiện A', slug: 'phu-kien-a', base_price: 100000 },
              { id: 3, name: 'Phụ kiện B', slug: 'phu-kien-b', base_price: 200000 },
            ],
          },
        };
      }
      return { data: { data: [] } };
    });

    await renderPage(variants);
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    const cards = await screen.findAllByTestId('related-card');
    expect(cards.map((card) => card.textContent)).toEqual(['Phụ kiện A', 'Phụ kiện B']);
    expect(cards.every((card) => card.getAttribute('data-show-price') === 'true')).toBe(true);
    expect(apiGetMock).toHaveBeenCalledWith('/products/test-phone/related', {
      params: { limit: 8 },
    });

    const reviews = screen.getByTestId('product-reviews');
    const heading = screen.getByRole('heading', { name: 'Sản phẩm liên quan' });
    expect(
      reviews.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    cleanup();
    apiGetMock.mockResolvedValue({ data: { data: [] } });
    await renderPage(variants);
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Sản phẩm liên quan' })).toBeNull(),
    );
  });

  it('shows the exact empty-image placeholder when no relevant image exists', async () => {
    const product = {
      ...buildProduct(variants),
      thumbnail: null,
      images: [],
    };

    const { container } = await renderPageWithProduct(
      product as unknown as Record<string, unknown>,
    );
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    expect(screen.getByText('Chưa có ảnh sản phẩm')).toBeTruthy();
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('excludes other SKU images from main and thumbs and resets manual selection on SKU change and reset', async () => {
    const product = {
      ...buildProduct(variants),
      thumbnail: { variant_id: 12, media: { url: '/thumb-12.jpg' } },
      images: [
        { variant_id: 11, media: { url: '/own-11.jpg' } },
        { variant_id: 12, media: { url: '/own-12.jpg' } },
        { variant_id: null, media: { url: '/general.jpg' } },
      ],
    };

    const { container } = await renderPageWithProduct(
      product as unknown as Record<string, unknown>,
    );
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    const mainImage = () =>
      container.querySelector('img[alt="Test phone"]')?.getAttribute('src') ?? '';
    const imageSources = () =>
      Array.from(container.querySelectorAll('img')).map(
        (image) => image.getAttribute('src') ?? '',
      );
    const galleryImage = (fragment: string) =>
      Array.from(container.querySelectorAll('img[alt="gallery"]')).find((image) =>
        image.getAttribute('src')?.includes(fragment),
      );

    expect(mainImage()).toContain('own-11');
    expect(
      imageSources().some((src) => src.includes('thumb-12') || src.includes('own-12')),
    ).toBe(false);

    const generalThumb = galleryImage('general');
    expect(generalThumb).toBeTruthy();
    fireEvent.click(generalThumb?.closest('button') as HTMLButtonElement);
    expect(mainImage()).toContain('general');

    fireEvent.click(byRole('Đen'));
    expect(mainImage()).toContain('thumb-12');
    expect(imageSources().some((src) => src.includes('own-11'))).toBe(false);

    const own12Thumb = galleryImage('own-12');
    expect(own12Thumb).toBeTruthy();
    fireEvent.click(own12Thumb?.closest('button') as HTMLButtonElement);
    expect(mainImage()).toContain('own-12');

    fireEvent.click(screen.getAllByRole('button', { name: 'Bỏ lựa chọn' })[0] as HTMLElement);
    expect(mainImage()).toContain('general');
  });

  it('renders named color swatches only from valid color codes and keeps size choices', async () => {
    const product = {
      ...buildProduct([] as Variant[]),
      name: 'Áo màu',
      slug: 'ao-mau',
      base_price: 100000,
      thumbnail: { media: { url: '/main.jpg' } },
      variants: [
        {
          id: 41,
          sku: 'AO-DO-M',
          price: 100000,
          stock_quantity: 4,
          options_summary: { 'Màu sắc': 'Đỏ', 'Kích cỡ': 'M' },
          attribute_values: [
            { id: 1, value: 'do', label: 'Đỏ', color_code: '#ff0000', attribute: { id: 1, name: 'Màu sắc', code: 'color' } },
            { id: 2, value: 'm', label: 'M', attribute: { id: 2, name: 'Kích cỡ', code: 'size' } },
          ],
        },
        {
          id: 42,
          sku: 'AO-XANH-M',
          price: 120000,
          stock_quantity: 4,
          options_summary: { 'Màu sắc': 'Xanh', 'Kích cỡ': 'M' },
          attribute_values: [
            { id: 3, value: 'xanh', label: 'Xanh', color_code: 'not-a-color', attribute: { id: 1, name: 'Màu sắc', code: 'color' } },
            { id: 4, value: 'm', label: 'M', attribute: { id: 2, name: 'Kích cỡ', code: 'size' } },
          ],
        },
      ],
    };

    await renderPageWithProduct(product as unknown as Record<string, unknown>);
    await screen.findByRole('button', { name: 'Thêm vào giỏ' });

    const redSwatch = byRole('Đỏ').querySelector('span[aria-hidden="true"]');
    expect(redSwatch?.getAttribute('style')).toContain('background-color');
    expect(byRole('Xanh').querySelector('span[aria-hidden="true"]')).toBeNull();
    expect(byRole('M').querySelector('span[aria-hidden="true"]')).toBeNull();

    fireEvent.click(byRole('Xanh'));
    expect(screen.getByText(/120\.000/)).toBeTruthy();
  });
});