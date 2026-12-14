import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import type { CustomPropertyStyle } from '@/types/style'
import styles from './Modal.module.scss'

interface ModalProps {
  title: string
  header?: ReactNode
  children: ReactNode
  onClose: () => void
  wide?: boolean
  style?: CustomPropertyStyle
}

export const Modal = ({
  title,
  header,
  children,
  onClose,
  wide = false,
  style,
}: ModalProps) =>
  createPortal(
    <div
      className={styles.backdrop}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className={`${styles.modal} ${wide ? styles.wide : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={style}
      >
        <header>
          {header ?? <h2>{title}</h2>}
          <button
            className={styles.close}
            type="button"
            title="Close"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        {children}
      </section>
    </div>,
    document.body,
  )
