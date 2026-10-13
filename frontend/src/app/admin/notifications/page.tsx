'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const MOCK_LOGS = [
  { id: 1, recipient: '0901234567', type: 'Zalo ZNS', status: 'Delivered', sentAt: '2026-10-17 14:30' },
  { id: 2, recipient: '0987654321', type: 'SMS', status: 'Failed', sentAt: '2026-10-17 10:15' },
];

export default function NotificationsPage() {
  const [template, setTemplate] = useState('Xin chao {name}, don hang {orderId} cua ban da duoc xac nhan.');

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-[--tenant-primary]">Notifications</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="bg-neutral-900 border-neutral-800">
          <CardHeader>
            <CardTitle className="text-white">Template Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea 
              value={template}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setTemplate(e.target.value)}
              className="min-h-[150px] bg-neutral-950 border-neutral-800 text-white"
              placeholder="Enter SMS / Zalo ZNS template..."
            />
            <Button className="bg-[--tenant-primary] hover:opacity-90 text-white w-full">
              Save Template
            </Button>
          </CardContent>
        </Card>

        <Card className="bg-neutral-900 border-neutral-800">
          <CardHeader>
            <CardTitle className="text-white">Notification Log</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {MOCK_LOGS.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-white">{log.recipient}</TableCell>
                    <TableCell className="text-white">{log.type}</TableCell>
                    <TableCell className={log.status === 'Delivered' ? 'text-green-500' : 'text-red-500'}>
                      {log.status}
                    </TableCell>
                    <TableCell className="text-white">{log.sentAt}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
