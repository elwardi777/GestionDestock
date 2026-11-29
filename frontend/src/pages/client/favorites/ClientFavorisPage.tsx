import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Card, CardContent, Chip, Container, IconButton, Typography } from '@mui/material'
import { Heart, ShoppingCart, Trash2 } from 'lucide-react'
import { useAuth } from '../../../contexts/AuthContext'
import { useCart } from '../../../contexts/CartContext'
import { API_URL } from '../../../services/api'
import { Product } from '../../../types'
import { formatCurrency } from '../../../utils/currency'
import { useToast } from '../../../components/notifications/ToastProvider'

const ClientFavorisPage: React.FC = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { addItem } = useCart()
  const { showToast } = useToast()
  const storageKey = `dfl_favorites_${user?.id || 'guest'}`

  const [favorites, setFavorites] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      setFavorites(saved ? JSON.parse(saved) : [])
    } catch {
      setFavorites([])
    }
  }, [storageKey])

  const removeFavorite = (productId: string) => {
    const next = favorites.filter((p) => p.id !== productId)
    setFavorites(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // ignore
    }
    showToast({ type: 'info', title: 'Favoris', message: 'Produit retiré de vos favoris.' })
  }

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

        {favorites.length === 0 ? (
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
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
              gap: 2.5,
            }}
          >
            {favorites.map((p) => {
              const available = p.is_active && p.quantity > 0
              return (
                <Card
                  key={p.id}
                  elevation={0}
                  sx={{
                    bgcolor: '#FFFFFF',
                    border: '1px solid #E5EBE7',
                    borderRadius: '16px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <Box sx={{ position: 'relative', height: 170, bgcolor: '#F7F9F8' }}>
                    <Box
                      component="img"
                      src={p.image_url ? `${API_URL}${p.image_url}` : '/store-assets/frais.webp'}
                      alt={p.name_fr}
                      onClick={() => navigate(`/produits/${p.id}`)}
                      sx={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }}
                    />
                    <IconButton
                      size="small"
                      onClick={() => removeFavorite(p.id)}
                      aria-label="Retirer des favoris"
                      sx={{
                        position: 'absolute',
                        top: 10,
                        right: 10,
                        bgcolor: 'rgba(255,255,255,0.92)',
                        color: '#C62828',
                        '&:hover': { bgcolor: '#FDECEC' },
                      }}
                    >
                      <Trash2 size={16} />
                    </IconButton>
                  </Box>
                  <CardContent sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 1.5 }}>
                    <Box>
                      <Typography
                        variant="subtitle2"
                        onClick={() => navigate(`/produits/${p.id}`)}
                        sx={{ fontWeight: 700, color: '#172B24', cursor: 'pointer', mb: 0.5 }}
                        noWrap
                      >
                        {p.name_fr}
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: '#087A3D' }}>
                          {formatCurrency(p.selling_price)} / {p.unit}
                        </Typography>
                        <Chip
                          label={available ? 'Disponible' : 'Rupture'}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            bgcolor: available ? '#E8F5EC' : '#FDECEC',
                            color: available ? '#087A3D' : '#C62828',
                          }}
                        />
                      </Box>
                    </Box>
                    <Button
                      fullWidth
                      variant="contained"
                      disabled={!available}
                      startIcon={<ShoppingCart size={16} />}
                      onClick={() => {
                        addItem(p, 1)
                        showToast({ type: 'success', title: 'Panier', message: `${p.name_fr} ajouté au panier.` })
                      }}
                      sx={{
                        borderRadius: '10px',
                        bgcolor: '#087A3D',
                        textTransform: 'none',
                        fontWeight: 600,
                        boxShadow: 'none',
                        '&:hover': { bgcolor: '#064E32', boxShadow: 'none' },
                      }}
                    >
                      Ajouter au panier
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

