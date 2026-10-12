import React from 'react';
import Link from 'next/link';

// Mock Data
const MOCK_PRODUCTS = [
  { id: 1, name: 'Sản phẩm 1', price: 150000, image: 'https://placehold.co/400x400/png' },
  { id: 2, name: 'Sản phẩm 2', price: 250000, image: 'https://placehold.co/400x400/png' },
  { id: 3, name: 'Sản phẩm 3', price: 350000, image: 'https://placehold.co/400x400/png' },
  { id: 4, name: 'Sản phẩm 4', price: 120000, image: 'https://placehold.co/400x400/png' },
  { id: 5, name: 'Sản phẩm 5', price: 450000, image: 'https://placehold.co/400x400/png' },
  { id: 6, name: 'Sản phẩm 6', price: 550000, image: 'https://placehold.co/400x400/png' },
];

export default function CollectionPage({ params }: { params: { slug: string } }) {
  return (
    <div className="container mx-auto px-4 py-8">
      {/* Breadcrumb / Header */}
      <div className="mb-8 border-b border-gray-200 pb-4 dark:border-gray-800">
        <h1 className="text-3xl font-bold capitalize text-gray-900 dark:text-white">
          Danh mục: {params.slug}
        </h1>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar Filter */}
        <aside className="w-full md:w-64 flex-shrink-0">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-3 text-gray-900 dark:text-white">Danh mục</h3>
              <ul className="space-y-2">
                <li><Link href="/collections/all" className="text-gray-600 hover:text-tenant-primary dark:text-gray-300">Tất cả sản phẩm</Link></li>
                <li><Link href="/collections/nam" className="text-gray-600 hover:text-tenant-primary dark:text-gray-300">Thời trang Nam</Link></li>
                <li><Link href="/collections/nu" className="text-gray-600 hover:text-tenant-primary dark:text-gray-300">Thời trang Nữ</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-3 text-gray-900 dark:text-white">Khoảng giá</h3>
              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded border-gray-300 text-tenant-primary focus:ring-tenant-primary" />
                  <span className="text-gray-600 dark:text-gray-300">Dưới 200.000đ</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded border-gray-300 text-tenant-primary focus:ring-tenant-primary" />
                  <span className="text-gray-600 dark:text-gray-300">200.000đ - 500.000đ</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded border-gray-300 text-tenant-primary focus:ring-tenant-primary" />
                  <span className="text-gray-600 dark:text-gray-300">Trên 500.000đ</span>
                </label>
              </div>
            </div>

            <button className="w-full py-2 bg-tenant-primary text-white rounded-md hover:opacity-90 transition-opacity">
              Áp dụng lọc
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1">
          {/* Top Bar: Sort */}
          <div className="flex justify-between items-center mb-6">
            <p className="text-gray-600 dark:text-gray-400">Hiển thị {MOCK_PRODUCTS.length} sản phẩm</p>
            <select className="border border-gray-300 rounded-md px-3 py-1.5 bg-white text-gray-900 dark:bg-gray-800 dark:border-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-tenant-primary">
              <option value="newest">Mới nhất</option>
              <option value="price_asc">Giá tăng dần</option>
              <option value="price_desc">Giá giảm dần</option>
            </select>
          </div>

          {/* Product Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {MOCK_PRODUCTS.map((product) => (
              <div key={product.id} className="group flex flex-col bg-white dark:bg-gray-900 rounded-lg overflow-hidden border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md transition-shadow">
                <div className="relative aspect-square overflow-hidden bg-gray-100 dark:bg-gray-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <button className="bg-tenant-primary text-white px-4 py-2 rounded-full transform translate-y-4 group-hover:translate-y-0 transition-all">
                      Thêm vào giỏ
                    </button>
                  </div>
                </div>
                <div className="p-4 flex flex-col flex-1">
                  <h3 className="font-medium text-gray-900 dark:text-white mb-1 truncate">
                    {product.name}
                  </h3>
                  <div className="mt-auto">
                    <span className="text-tenant-primary font-bold">
                      {product.price.toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
