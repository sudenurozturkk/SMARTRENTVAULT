import './Skeleton.css'

interface SkeletonProps {
  width?: string
  height?: string
  borderRadius?: string
  className?: string
}

export function Skeleton({ 
  width = '100%', 
  height = '1rem', 
  borderRadius = '0.5rem',
  className = ''
}: SkeletonProps) {
  return (
    <div 
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius }}
    />
  )
}

export function CardSkeleton() {
  return (
    <div className="card-skeleton">
      <Skeleton width="40%" height="1rem" />
      <Skeleton width="60%" height="2rem" />
      <Skeleton width="100%" height="2.5rem" borderRadius="0.5rem" />
    </div>
  )
}

export function ContractInfoSkeleton() {
  return (
    <div className="contract-info-skeleton">
      <div className="skeleton-header">
        <Skeleton width="150px" height="1.5rem" />
        <Skeleton width="80px" height="2rem" borderRadius="1rem" />
      </div>
      <div className="skeleton-grid">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="skeleton-item">
            <Skeleton width="60%" height="0.75rem" />
            <Skeleton width="80%" height="1.25rem" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="dashboard-skeleton">
      <Skeleton width="250px" height="2rem" className="mb-4" />
      <ContractInfoSkeleton />
      <div className="skeleton-cards">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  )
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="table-skeleton">
      <div className="table-skeleton-header">
        <Skeleton width="20%" height="1rem" />
        <Skeleton width="25%" height="1rem" />
        <Skeleton width="20%" height="1rem" />
        <Skeleton width="15%" height="1rem" />
      </div>
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="table-skeleton-row">
          <Skeleton width="20%" height="1rem" />
          <Skeleton width="25%" height="1rem" />
          <Skeleton width="20%" height="1rem" />
          <Skeleton width="15%" height="1rem" />
        </div>
      ))}
    </div>
  )
}

export default Skeleton
