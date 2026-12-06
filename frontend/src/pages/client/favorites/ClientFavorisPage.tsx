import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Card, CardContent, Chip, Container, IconButton, Skeleton, Typography } from '@mui/material'
import { Check, Heart, ShoppingCart, Trash2 } from 'lucide-react'
import { useCart } from '../../../contexts/CartContext'
import { useFavorites } from '../../../contexts/FavoritesContext'
import { API_URL } from '../../../services/api'
import { formatCurrency } from '../../../utils/currency'
import { useToast } from '../../../components/notifications/ToastProvider'

const ClientFavorisPage: React.FC = () => {
  const navigate = useNavigate()
  const { addItem } = useCart()
  const { showToast } = useToast()
  const { favorites, isLoading, removeFavorite } = useFavorites()
  const [justAddedIds, setJustAddedIds] = useState<Record<string, boolean>>({})

  return (
    <Box sx={{ bgcolor: '#F7F9F8', minHeight: '75vh', py: { xs: 3, md: 4 } }} className="dfl-fade-in">
      <Container maxWidth="lg">
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexWrap: 'wrap', gap: 1.5 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#172B24' }}>
              Mes Favoris
            </Typography>
            <Typography variant="body2" sx={{ color: '#718078' }}>
              Retrouvez vos produits préférés et ajoutez-les rapidement au panier
            </Typography>
          </Box>
          <Button
            variant="outlined"
            onClick={() => navigate('/produits')}
            sx={{ borderRadius: '10px', borderColor: '#087A3D', color: '#087A3D', textTransform: 'none', fontWeight: 600 }}
          >
            Découvrir le catalogue
          </Button>
        </Box>

        {isLoading ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
              gap: 2.5,
            }}
          >
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} variant="rounded" height={280} sx={{ borderRadius: '16px' }} />
            ))}
          </Box>
        ) : favorites.length === 0 ? (
          <Card elevation={0} sx={{ bgcolor: '#FFFFFF', border: '1px solid #E5EBE7', borderRadius: '18px' }}>
            <CardContent sx={{ py: 7, textAlign: 'center' }}>
              <Heart size={40} color="#718078" style={{ marginBottom: 12, opacity: 0.6 }} />
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#172B24', mb: 0.75 }}>
                Aucun favori pour le moment
              </Typography>
              <Typography variant="body2" sx={{ color: '#718078', mb: 2.5 }}>
                Parcourez nos fruits et légumes frais pour enregistrer vos produits préférés.
              </Typography>
              <Button
                variant="contained"
                onClick={() => navigate('/produits')}
                sx={{ borderRadius: '10px', bgcolor: '#087A3D', textTransform: 'none', fontWeight: 600, boxShadow: 'none', '&:hover': { bgcolor: '#064E32' } }}
              >
                Voir les produits
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, minmax(0, 1fr))',
                md: 'repeat(3, minmax(0, 1fr))',
                lg: 'repeat(4, minmax(0, 1fr))',
              },
              gap: 3,
              '@keyframes favCardIn': {
                from: { opacity: 0, transform: 'translateY(14px)' },
                to: { opacity: 1, transform: 'translateY(0)' },
              },
            }}
          >
            {favorites.map((p, idx) => {
              const available = p.is_active && p.quantity > 0
              const isLimited = available && p.stock_status === 'faible'
              const isJustAdded = Boolean(justAddedIds[p.id])
              const slugOrId = p.slug || p.id

              return (
                <Card
                  key={p.id}
                  elevation={0}
                  sx={{
                    bgcolor: '#FFFFFF',
                    border: '1px solid #E5EBE7',
                    borderRadius: '20px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 4px 16px rgba(6, 78, 50, 0.04)',
                    transition:
                      'transform 350ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 350ms ease, border-color 350ms ease',
                    animation: 'favCardIn 420ms cubic-bezier(0.22, 1, 0.36, 1) both',
                    animationDelay: `${Math.min(idx * 55, 330)}ms`,
                    '&:hover': {
                      transform: 'translateY(-6px)',
                      boxShadow: '0 16px 32px rgba(8, 122, 61, 0.12)',
                      borderColor: '#A7D7B8',
                      '& .fav-card-img': {
                        transform: 'scale(1.05)',
                      },
                    },
                    '@media (prefers-reduced-motion: reduce)': {
                      animation: 'none',
                      transition: 'none',
                      '&:hover': { transform: 'none', '& .fav-card-img': { transform: 'none' } },
                    },
                  }}
                >
                  <Box
                    sx={{
                      position: 'relative',
                      height: 195,
                      bgcolor: '#F3F7F4',
                      overflow: 'hidden',
                    }}
                  >
                    <Box
                      component="img"
                      className="fav-card-img"
                      src={p.image_url ? `${API_URL}${p.image_url}` : '/store-assets/frais-removebg-preview.png'}
                      alt={p.name_fr}
                      onClick={() => navigate(`/produits/${slugOrId}`)}
                      sx={{
                        width: '100%',
                        height: '100%',
                        objectFit: p.image_url ? 'cover' : 'contain',
                        cursor: 'pointer',
                        transition: 'transform 400ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />

                    <Chip
                      label={!available ? 'Rupture' : isLimited ? 'Stock limité' : 'Disponible'}
                      size="small"
                      sx={{
                        position: 'absolute',
                        top: 12,
                        left: 12,
                        height: 24,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        bgcolor: !available ? '#FEE2E2' : isLimited ? '#FEF3C7' : '#E8F5EC',
                        color: !available ? '#DC2626' : isLimited ? '#D97706' : '#087A3D',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                      }}
                    />

                    <IconButton
                      size="small"
                      onClick={() => removeFavorite(p.id)}
                      aria-label="Retirer des favoris"
                      sx={{
                        position: 'absolute',
                        top: 12,
                        right: 12,
                        width: 34,
                        height: 34,
                        bgcolor: 'rgba(255,255,255,0.96)',
                        color: '#DC2626',
                        boxShadow: '0 2px 10px rgba(0,0,0,0.08)',
                        transition: 'transform 200ms ease, background-color 200ms ease',
                        '&:hover': {
                          bgcolor: '#FEE2E2',
                          transform: 'scale(1.08)',
                        },
                      }}
                    >
                      <Trash2 size={16} />
                    </IconButton>
                  </Box>

                  <CardContent
                    sx={{
                      p: 2.25,
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 2,
                    }}
                  >
                    <Box>
                      <Typography
                        variant="subtitle1"
                        onClick={() => navigate(`/produits/${slugOrId}`)}
                        sx={{
                          fontWeight: 700,
                          color: '#172B24',
                          cursor: 'pointer',
                          mb: 0.75,
                          lineHeight: 1.3,
                          '&:hover': { color: '#087A3D' },
                        }}
                        noWrap
                      >
                        {p.name_fr}
                      </Typography>

                      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
                        <Typography variant="h6" sx={{ fontWeight: 800, color: '#087A3D', fontSize: '1.1rem' }}>
                          {formatCurrency(p.selling_price)}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#718078', fontWeight: 600 }}>
                          / {p.unit}
                        </Typography>
                      </Box>
                    </Box>

                    <Button
                      fullWidth
                      variant="contained"
                      disabled={!available}
                      startIcon={isJustAdded ? <Check size={17} /> : <ShoppingCart size={17} />}
                      onClick={() => {
                        addItem(p, 1)
                        setJustAddedIds((prev) => ({ ...prev, [p.id]: true }))
                        showToast({ type: 'success', title: 'Panier', message: `${p.name_fr} ajouté au panier.` })
                        setTimeout(() => {
                          setJustAddedIds((prev) => ({ ...prev, [p.id]: false }))
                        }, 1100)
                      }}
                      sx={{
                        py: 1.1,
                        borderRadius: '12px',
                        background: !available
                          ? '#CBD5E1'
                          : isJustAdded
                          ? 'linear-gradient(135deg, #064E32 0%, #043924 100%)'
                          : 'linear-gradient(135deg, #087A3D 0%, #065F30 100%)',
                        color: '#FFFFFF',
                        textTransform: 'none',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        boxShadow: available ? '0 4px 12px rgba(8, 122, 61, 0.22)' : 'none',
                        transition: 'transform 200ms ease, box-shadow 200ms ease',
                        '&:hover': {
                          background: 'linear-gradient(135deg, #065F30 0%, #043924 100%)',
                          transform: available ? 'translateY(-1px) scale(1.01)' : 'none',
                          boxShadow: available ? '0 6px 16px rgba(8, 122, 61, 0.3)' : 'none',
                        },
                        '&:active': {
                          transform: available ? 'scale(0.98)' : 'none',
                        },
                      }}
                    >
                      {!available ? 'Indisponible' : isJustAdded ? 'Ajouté au panier' : 'Ajouter au panier'}
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </Box>
        )}
      </Container>
    </Box>
  )
}

export default ClientFavorisPage

