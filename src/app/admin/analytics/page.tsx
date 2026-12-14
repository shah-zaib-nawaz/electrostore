'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, Sparkles, Cpu, Clock } from 'lucide-react';
import { getSearchAnalyticsAction } from '@/actions/admin-operations';

type SearchAnalytics = Awaited<ReturnType<typeof getSearchAnalyticsAction>>;

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<SearchAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getSearchAnalyticsAction()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Failed to load search telemetry');
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-destructive">
          {error}
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Search & AI Telemetry</h1>
        <p className="text-sm text-muted-foreground">
          Real-time metrics from MongoDB Atlas $rankFusion hybrid search and ElectroBot AI ({data.totalSearches} logged queries)
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Average Search Latency</CardTitle>
            <Clock className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.avgLatencyMs} ms</div>
            <p className="text-xs text-emerald-500 mt-1">Sub-250ms target met ({data.sub250Pct}%)</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Semantic Intent Ratio</CardTitle>
            <Sparkles className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.semanticIntentPct}%</div>
            <p className="text-xs text-muted-foreground mt-1">Routed through $vectorSearch (0.7 weight)</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Query Match Hit Rate</CardTitle>
            <Cpu className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.matchRatePct}%</div>
            <p className="text-xs text-muted-foreground mt-1">Resolved via $rankFusion & $search token index</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Search className="h-5 w-5 text-primary" />
            Live Search Execution Log
          </CardTitle>
          <CardDescription>
            Recorded asynchronously via Next.js 16 after() into SearchLog collection
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Search Query</TableHead>
                <TableHead>Latency</TableHead>
                <TableHead>Matches</TableHead>
                <TableHead>Engine Routing</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-8">
                    No search queries logged yet. Try searching on /products to record live telemetry.
                  </TableCell>
                </TableRow>
              ) : (
                data.logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-medium text-xs">
                      &quot;{log.query}&quot;
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      <span className={log.latencyMs < 100 ? 'text-emerald-500 font-bold' : 'text-foreground'}>
                        {log.latencyMs} ms
                      </span>
                    </TableCell>
                    <TableCell className="text-xs">{log.count} items</TableCell>
                    <TableCell>
                      {log.hasSemanticIntent ? (
                        <Badge variant="default" className="text-[11px] gap-1">
                          <Sparkles className="h-3 w-3" />
                          $rankFusion (Hybrid)
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[11px]">
                          Exact SKU Token
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
