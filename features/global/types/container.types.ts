export interface MainContentProps {
  children: React.ReactNode
}

export interface ContainerOuterProps {
  children: React.ReactNode
  className?: string
  as?: React.ElementType
}

export interface ContainerInnerProps {
  children: React.ReactNode
  className?: string
  as?: React.ElementType
}

export interface ContainerProps {
  children: React.ReactNode
  className?: string
  innerClassName?: string
  as?: React.ElementType
}
