import React from 'react'
import { Box, Button, Typography, useTheme, useMediaQuery } from '@mui/material'
import { ChevronLeft, ChevronRight } from 'lucide-react'

interface MobilePaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  totalItems?: number
  itemsPerPage?: number
}

const MobilePagination: React.FC<MobilePaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  itemsPerPage = 6,
}) => {
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))

  if (!isMobile || totalPages <= 1) return null

  const startItem = (currentPage - 1) * itemsPerPage + 1
  const endItem = Math.min(currentPage * itemsPerPage, totalItems || currentPage * itemsPerPage)

  const handlePrevious = () => {
    if (currentPage > 1) onPageChange(currentPage - 1)
  }

  const handleNext = () => {
    if (currentPage < totalPages) onPageChange(currentPage + 1)
  }

  // Show page numbers with ellipsis for many pages
  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    const maxVisible = 5

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i)
      }
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, '...', totalPages)
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages)
      } else {
        pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages)
      }
    }

    return pages
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 1.5,
        py: 2,
        px: 2,
        mt: 2,
      }}
    >
      {/* Info text */}
      {totalItems && (
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Affichage {startItem}-{endItem} sur {totalItems}
        </Typography>
      )}

      {/* Page numbers */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap', justifyContent: 'center' }}>
        <Button
          onClick={handlePrevious}
          disabled={currentPage === 1}
          size="small"
          sx={{
            minWidth: 36,
            height: 36,
            p: 0,
            borderRadius: '8px',
            bgcolor: currentPage === 1 ? 'action.disabledBackground' : 'primary.main',
            color: currentPage === 1 ? 'text.disabled' : 'white',
            '&:hover': {
              bgcolor: currentPage === 1 ? 'action.disabledBackground' : 'primary.dark',
            },
            '&:disabled': {
              bgcolor: 'action.disabledBackground',
            },
          }}
        >
          <ChevronLeft size={18} />
        </Button>

        {getPageNumbers().map((page, idx) =>
          typeof page === 'number' ? (
            <Button
              key={idx}
              onClick={() => onPageChange(page)}
              size="small"
              sx={{
                minWidth: 36,
                height: 36,
                p: 0,
                borderRadius: '8px',
                bgcolor: page === currentPage ? 'primary.main' : 'action.hover',
                color: page === currentPage ? 'white' : 'text.primary',
                fontWeight: page === currentPage ? 600 : 400,
                '&:hover': {
                  bgcolor: page === currentPage ? 'primary.dark' : 'action.selected',
                },
              }}
            >
              {page}
            </Button>
          ) : (
            <Typography key={idx} sx={{ px: 0.5, color: 'text.secondary' }}>
              {page}
            </Typography>
          )
        )}

        <Button
          onClick={handleNext}
          disabled={currentPage === totalPages}
          size="small"
          sx={{
            minWidth: 36,
            height: 36,
            p: 0,
            borderRadius: '8px',
            bgcolor: currentPage === totalPages ? 'action.disabledBackground' : 'primary.main',
            color: currentPage === totalPages ? 'text.disabled' : 'white',
            '&:hover': {
              bgcolor: currentPage === totalPages ? 'action.disabledBackground' : 'primary.dark',
            },
            '&:disabled': {
              bgcolor: 'action.disabledBackground',
            },
          }}
        >
          <ChevronRight size={18} />
        </Button>
      </Box>
    </Box>
  )
}

export default MobilePagination
