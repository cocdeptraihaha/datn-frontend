"use client";

import React, { useState } from 'react';
import { Package, Truck, MapPin, User } from 'lucide-react';

const EMPTY_COPY: Record<string, { title: string; description: string }> = {
  orders: {
    title: 'Không có dữ liệu',
    description: 'Bạn chưa có đơn hàng nào.',
  },
  status: {
    title: 'Không có dữ liệu',
    description: 'Không có đơn hàng nào đang được xử lý.',
  },
  address: {
    title: 'Không có dữ liệu',
    description: 'Bạn chưa lưu địa chỉ giao hàng nào.',
  },
};

export default function AccountPage() {
  const [activeTab, setActiveTab] = useState('orders');

  return (
    <div className="container mx-auto py-10 px-4 md:px-6 max-w-6xl min-h-[70vh]">
      <h1 className="text-3xl font-bold mb-8 text-tenant-primary">Tài khoản của tôi</h1>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar */}
        <aside className="w-full md:w-64 flex-shrink-0">
          <div className="bg-gray-50 rounded-lg p-6 mb-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-tenant-primary/10 rounded-full flex items-center justify-center text-tenant-primary">
                <User size={24} />
              </div>
              <div>
                <p className="font-semibold text-gray-900">Khách hàng</p>
                <p className="text-sm text-gray-500">Chưa đăng nhập</p>
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            <button
              onClick={() => setActiveTab('orders')}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left rounded-md transition-colors ${
                activeTab === 'orders'
                  ? 'bg-tenant-primary/10 text-tenant-primary font-medium'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Package size={20} />
              Lịch sử đơn hàng
            </button>
            <button
              onClick={() => setActiveTab('status')}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left rounded-md transition-colors ${
                activeTab === 'status'
                  ? 'bg-tenant-primary/10 text-tenant-primary font-medium'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Truck size={20} />
              Trạng thái đơn
            </button>
            <button
              onClick={() => setActiveTab('address')}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left rounded-md transition-colors ${
                activeTab === 'address'
                  ? 'bg-tenant-primary/10 text-tenant-primary font-medium'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <MapPin size={20} />
              Sổ địa chỉ
            </button>
          </nav>
        </aside>

        {/* Content Area */}
        <main className="flex-1">
          <div className="bg-white rounded-lg border border-dashed border-gray-300 px-6 py-16 text-center">
            <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <h2 className="font-semibold text-gray-800">
              {EMPTY_COPY[activeTab]?.title || 'Không có dữ liệu'}
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              {EMPTY_COPY[activeTab]?.description || ''}
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
