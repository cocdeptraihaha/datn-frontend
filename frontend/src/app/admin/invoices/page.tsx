import React from 'react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const MOCK_INVOICES = [
  { id: 'INV-001', customer: 'Nguyen Van A', amount: 1500000, status: 'Paid', date: '2026-10-17' },
  { id: 'INV-002', customer: 'Tran Thi B', amount: 2300000, status: 'Pending', date: '2026-10-16' },
];

export default function InvoicesPage() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold tracking-tight text-[--tenant-primary]">Invoices</h1>
        <Button 
          onClick={() => console.log('Exporting PDF...')} 
          className="bg-[--tenant-primary] hover:opacity-90 text-white"
        >
          Export PDF
        </Button>
      </div>

      <div className="rounded-md border border-neutral-800 dark:border-neutral-800">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice ID</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {MOCK_INVOICES.map((invoice) => (
              <TableRow key={invoice.id}>
                <TableCell className="font-medium">{invoice.id}</TableCell>
                <TableCell>{invoice.customer}</TableCell>
                <TableCell>{invoice.amount.toLocaleString()} VND</TableCell>
                <TableCell>{invoice.status}</TableCell>
                <TableCell>{invoice.date}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
