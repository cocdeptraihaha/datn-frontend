"use client";

import React, { useState } from 'react';
import { Package, Truck, MapPin, Key, User } from 'lucide-react';

// Mock data
const MOCK_USER = {
  name: "Nguyễn Văn A",
  email: "nguyenvana@example.com",
  phone: "0901234567"
};

const MOCK_ORDERS = [
  { id: "ORD-1001", date: "2026-10-10", total: "1,250,000 đ", status: "Delivered", items: 2 },
  { id: "ORD-1002", date: "2026-10-11", total: "450,000 đ", status: "Processing", items: 1 }
];

const MOCK_ADDRESSES = [
  { id: 1, type: "Nhà riêng", name: "Nguyễn Văn A", phone: "0901234567", address: "123 Đường ABC, Quận 1, TP.HCM", isDefault: true },
  { id: 2, type: "Công ty", name: "Nguyễn Văn A", phone: "0901234567", address: "456 Tòa nhà XYZ, Quận 3, TP.HCM", isDefault: false }
];

export default function AccountPage() {
  const [activeTab, setActiveTab] = useState('orders');

  return (
    <div className="container mx-auto py-10 px-4 md:px-6 max-w-6xl min-h-[70vh]">
      <h1 className="text-3xl font-bold mb-8 text-tenant-primary">Tài khoản của tôi</h1>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar */}
        <aside className="w-full md:w-64 flex-shrink-0">
          <div className="bg-gray-50 rounded-lg p-6 mb-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-tenant-primary/10 rounded-full flex items-center justify-center text-tenant-primary">
                <User size={24} />
              </div>
              <div>
                <p className="font-semibold text-gray-900">{MOCK_USER.name}</p>
                <p className="text-sm text-gray-500 truncate">{MOCK_USER.email}</p>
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
            <button
              onClick={() => setActiveTab('password')}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left rounded-md transition-colors ${
                activeTab === 'password'
                  ? 'bg-tenant-primary/10 text-tenant-primary font-medium'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Key size={20} />
              Đổi mật khẩu
            </button>
          </nav>
        </aside>

        {/* Content Area */}
        <main className="flex-1">
          {/* Orders Tab */}
          {activeTab === 'orders' && (
            <div>
              <h2 className="text-2xl font-semibold mb-6">Lịch sử đơn hàng</h2>
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-4 text-sm font-medium text-gray-500">Mã đơn</th>
                        <th className="px-6 py-4 text-sm font-medium text-gray-500">Ngày đặt</th>
                        <th className="px-6 py-4 text-sm font-medium text-gray-500">Sản phẩm</th>
                        <th className="px-6 py-4 text-sm font-medium text-gray-500">Tổng tiền</th>
                        <th className="px-6 py-4 text-sm font-medium text-gray-500">Trạng thái</th>
                        <th className="px-6 py-4 text-sm font-medium text-gray-500">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {MOCK_ORDERS.map((order) => (
                        <tr key={order.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 text-sm font-medium text-gray-900">{order.id}</td>
                          <td className="px-6 py-4 text-sm text-gray-500">{order.date}</td>
                          <td className="px-6 py-4 text-sm text-gray-500">{order.items} sản phẩm</td>
                          <td className="px-6 py-4 text-sm font-medium text-tenant-primary">{order.total}</td>
                          <td className="px-6 py-4 text-sm">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              order.status === 'Delivered'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}>
                              {order.status === 'Delivered' ? 'Đã giao' : 'Đang xử lý'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm">
                            <button className="text-tenant-primary hover:underline">Xem chi tiết</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Status Tab */}
          {activeTab === 'status' && (
            <div>
              <h2 className="text-2xl font-semibold mb-6">Trạng thái đơn hàng hiện tại</h2>
              {MOCK_ORDERS.filter(o => o.status !== 'Delivered').map((order) => (
                <div key={order.id} className="bg-white rounded-lg border border-gray-200 p-6 mb-4">
                  <div className="flex flex-wrap justify-between items-center mb-6">
                    <div>
                      <p className="text-sm text-gray-500">Đơn hàng <span className="font-semibold text-gray-900">{order.id}</span></p>
                      <p className="text-sm text-gray-500">Đặt ngày {order.date}</p>
                    </div>
                    <div className="text-right mt-2 sm:mt-0">
                      <p className="text-sm text-gray-500">Dự kiến giao:</p>
                      <p className="font-semibold text-tenant-primary">15/10/2026</p>
                    </div>
                  </div>

                  {/* Progress bar mock */}
                  <div className="relative pt-8 pb-4">
                    <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-gray-200">
                      <div style={{ width: "50%" }} className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-tenant-primary"></div>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500">
                      <div className="text-tenant-primary font-medium">Đã xác nhận</div>
                      <div className="text-tenant-primary font-medium">Đang giao</div>
                      <div>Đã nhận</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Address Tab */}
          {activeTab === 'address' && (
            <div>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-semibold">Sổ địa chỉ</h2>
                <button className="bg-tenant-primary text-white px-4 py-2 rounded-md hover:bg-tenant-primary/90 transition-colors text-sm font-medium">
                  + Thêm địa chỉ mới
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {MOCK_ADDRESSES.map((address) => (
                  <div key={address.id} className="bg-white rounded-lg border border-gray-200 p-5 relative">
                    {address.isDefault && (
                      <span className="absolute top-4 right-4 bg-tenant-primary/10 text-tenant-primary text-xs font-semibold px-2 py-1 rounded">
                        Mặc định
                      </span>
                    )}
                    <h3 className="font-semibold text-gray-900 mb-1 flex items-center gap-2">
                      {address.name}
                      <span className="text-xs font-normal text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{address.type}</span>
                    </h3>
                    <p className="text-sm text-gray-600 mb-2">{address.phone}</p>
                    <p className="text-sm text-gray-600 mb-4">{address.address}</p>

                    <div className="flex gap-3 text-sm mt-4 pt-4 border-t border-gray-100">
                      <button className="text-tenant-primary hover:underline font-medium">Chỉnh sửa</button>
                      {!address.isDefault && (
                        <button className="text-red-500 hover:underline font-medium">Xóa</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Password Tab */}
          {activeTab === 'password' && (
            <div className="max-w-md">
              <h2 className="text-2xl font-semibold mb-6">Đổi mật khẩu</h2>
              <form className="space-y-4 bg-white p-6 rounded-lg border border-gray-200">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu hiện tại</label>
                  <input type="password" placeholder="••••••••" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:border-transparent" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu mới</label>
                  <input type="password" placeholder="••••••••" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:border-transparent" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Xác nhận mật khẩu mới</label>
                  <input type="password" placeholder="••••••••" className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:border-transparent" />
                </div>
                <button type="button" className="w-full bg-tenant-primary text-white font-medium py-2 px-4 rounded-md hover:bg-tenant-primary/90 transition-colors mt-6">
                  Cập nhật mật khẩu
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
