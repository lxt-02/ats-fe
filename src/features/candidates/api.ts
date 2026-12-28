import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ParseStatus, Stage } from '@/features/pipeline/types'
import { request, type Page } from '@/lib/api'

export interface CandidateItem {
  id: number
  fullName: string | null
  email: string | null
  phone: string | null
  source: string | null
  duplicate: boolean
  skills: string[]
  latestCv: { id: number; fileName: string; parseStatus: ParseStatus } | null
  applicationCount: number
  createdAt: string
}

export interface Cv {
  id: number
  fileName: string
  sizeBytes: number
  parseStatus: ParseStatus
  parseMessage: string | null
  parsedData: { education: string[] | null; experience: string[] | null } | null
  uploadedAt: string
}

export interface Candidate {
  id: number
  fullName: string | null
  email: string | null
  phone: string | null
  source: string | null
  duplicate: boolean
  duplicateOfId: number | null
  skills: { id: number; name: string }[]
  experienceYears: number | null
  cvs: Cv[]
  applications: { id: number; code: string; jobId: number; jobTitle: string; status: Stage; appliedAt: string }[]
}

export interface ImportResult {
  imported: number
  failed: number
  results: { fileName: string; success: boolean; candidateId: number | null; message: string | null }[]
}

export interface CandidateSearch {
  keyword: string
  skillIds: string
  jobId: string
  parseStatus: string
  duplicate: string
  page: number
}

export const CANDIDATE_PAGE_SIZE = 20

export function useCandidates(search: CandidateSearch) {
  return useQuery({
    queryKey: ['candidates', 'list', search],
    queryFn: ({ signal }) =>
      request<Page<CandidateItem>>('/candidates', { query: { ...search, size: CANDIDATE_PAGE_SIZE, sort: 'createdAt,desc' }, signal }),
    placeholderData: keepPreviousData,
  })
}

export function useCandidate(id: number) {
  return useQuery({
    queryKey: ['candidates', 'detail', id],
    queryFn: () => request<Candidate>(`/candidates/${id}`),
    // CVs are parsed in the background after the upload.
    refetchInterval: ({ state }) => (state.data?.cvs.some((cv) => cv.parseStatus === 'PENDING') ? 3000 : false),
  })
}

function useCandidateMutation<V, R>(mutationFn: (variables: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all(['candidates', 'pipeline', 'jobs'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  })
}

interface ProfileUpdate {
  id: number
  fullName: string | null
  email: string | null
  phone: string | null
  skillIds: number[]
  experienceYears: number | null
}

export const useUpdateCandidate = () =>
  useCandidateMutation(({ id, ...body }: ProfileUpdate) => request<Candidate>(`/candidates/${id}`, { method: 'PUT', body }))

export const useReparse = () =>
  useCandidateMutation(({ id, cvId }: { id: number; cvId: number }) => request<Cv>(`/candidates/${id}/cvs/${cvId}/parse`, { method: 'POST' }))

export const useImportCvs = () =>
  useCandidateMutation(({ files, jobId }: { files: File[]; jobId: string | null }) => {
    const form = new FormData()
    files.forEach((file) => form.append('files', file))
    if (jobId) form.set('jobId', jobId)
    // The page only sends CVs after the recruiter has confirmed this (BRULE-26).
    form.set('candidatesAgreed', 'true')
    return request<ImportResult>('/candidates/import', { method: 'POST', body: form })
  })
