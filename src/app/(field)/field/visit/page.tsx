'use client';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import VisitScreen from '@/components/field/VisitScreen';
import { FieldSkeleton } from '@/components/field/FieldShell';

/** One page for every land, so the phone can keep it and open it without internet. */
function Page() { const id = useSearchParams().get('land') || ''; return <VisitScreen key={id} id={id} />; }
export default function VisitPage() { return <Suspense fallback={<FieldSkeleton />}><Page /></Suspense>; }
