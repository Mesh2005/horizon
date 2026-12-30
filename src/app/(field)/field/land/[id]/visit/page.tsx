'use client';
import { useParams } from 'next/navigation';
import VisitScreen from '@/components/field/VisitScreen';

export default function OldVisitPage() { return <VisitScreen id={useParams<{ id: string }>().id} />; }
