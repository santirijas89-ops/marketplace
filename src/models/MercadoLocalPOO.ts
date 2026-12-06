import { supabase } from '../lib/supabase';

export type EstadoPublicacion = 'active' | 'sold' | 'pending' | 'hidden';
export type CondicionProducto = 'Nuevo' | 'Usado';

export interface IPublicable {
  validarDatos(): string[];
  obtenerResumen(): string;
  toDatabaseRow(): Record<string, unknown>;
}

export class Usuario {
  private readonly id: string;
  private nombre: string;
  private calificacion: number;
  private verificado: boolean;
  private telefonoWhatsApp: string | null;

  constructor(
    id: string,
    nombre: string,
    telefonoWhatsApp: string | null = null,
    calificacion = 5.0,
    verificado = true
  ) {
    this.id = id;
    this.nombre = nombre.trim() || 'Vecino de Puerto Boyacá';
    this.telefonoWhatsApp = telefonoWhatsApp ? this.normalizarTelefono(telefonoWhatsApp) : null;
    this.calificacion = calificacion;
    this.verificado = verificado;
  }

  private normalizarTelefono(telefono: string): string {
    const digitos = telefono.replace(/\D/g, '');
    if (!digitos) return '';
    return digitos.startsWith('57') ? digitos : `57${digitos}`;
  }

  public getId(): string {
    return this.id;
  }

  public getNombre(): string {
    return this.nombre;
  }

  public getTelefonoWhatsApp(): string | null {
    return this.telefonoWhatsApp;
  }

  public getCalificacion(): number {
    return this.calificacion;
  }

  public esVerificado(): boolean {
    return this.verificado;
  }

  public generarEnlaceContacto(tituloAnuncio: string): string {
    if (!this.telefonoWhatsApp) return '#';
    const mensaje = encodeURIComponent(
      `Hola ${this.nombre}, me interesa tu publicación en REVO Puerto Boyacá: ${tituloAnuncio}`
    );
    return `https://wa.me/${this.telefonoWhatsApp}?text=${mensaje}`;
  }
}

export class Publicacion implements IPublicable {
  protected id?: string;
  protected titulo: string;
  protected categoria: string;
  protected precio: number;
  protected descripcion: string;
  protected condicion: CondicionProducto;
  protected barrio: string;
  protected imagenPrincipal: string;
  protected galeria: string[];
  protected estado: EstadoPublicacion;
  protected vendedor: Usuario;

  constructor(params: {
    id?: string;
    titulo: string;
    categoria: string;
    precio: number;
    descripcion: string;
    condicion: CondicionProducto;
    barrio: string;
    imagenPrincipal: string;
    galeria?: string[];
    estado?: EstadoPublicacion;
    vendedor: Usuario;
  }) {
    this.id = params.id;
    this.titulo = params.titulo.trim();
    this.categoria = params.categoria;
    this.precio = params.precio;
    this.descripcion = params.descripcion.trim();
    this.condicion = params.condicion;
    this.barrio = params.barrio;
    this.imagenPrincipal = params.imagenPrincipal;
    this.galeria = params.galeria && params.galeria.length > 0 ? params.galeria : [params.imagenPrincipal];
    this.estado = params.estado ?? 'active';
    this.vendedor = params.vendedor;
  }

  public validarDatos(): string[] {
    const errores: string[] = [];
    if (this.titulo.length < 4) {
      errores.push('El título debe tener al menos 4 caracteres.');
    }
    if (this.precio <= 0 || Number.isNaN(this.precio)) {
      errores.push('El precio en pesos colombianos (COP) debe ser mayor a cero.');
    }
    if (!this.barrio) {
      errores.push('Debe seleccionar un barrio o sector de Puerto Boyacá.');
    }
    if (!this.imagenPrincipal) {
      errores.push('Debe incluir al menos una fotografía del artículo.');
    }
    return errores;
  }

  public marcarComoVendida(): void {
    this.estado = 'sold';
  }

  public reactivar(): void {
    this.estado = 'active';
  }

  public obtenerPrecioFormateado(): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(this.precio);
  }

  public obtenerResumen(): string {
    return `${this.titulo} (${this.condicion}) - ${this.obtenerPrecioFormateado()} en ${this.barrio}, Puerto Boyacá`;
  }

  public toDatabaseRow(): Record<string, unknown> {
    return {
      title: this.titulo,
      category: this.categoria,
      price: this.precio,
      description: this.descripcion,
      condition: this.condicion,
      location: this.barrio,
      image: this.imagenPrincipal,
      gallery: this.galeria,
      status: this.estado,
      seller_id: this.vendedor.getId(),
      seller_name: this.vendedor.getNombre(),
      seller_rating: this.vendedor.getCalificacion(),
      seller_verified: this.vendedor.esVerificado(),
      seller_phone: this.vendedor.getTelefonoWhatsApp(),
    };
  }
}

export class Motocicleta extends Publicacion {
  private modeloAnio: number;
  private cilindrajeCc: number;
  private kilometraje: number;
  private soatVigente: boolean;
  private tecnomecanicaVigente: boolean;

  constructor(params: {
    id?: string;
    titulo: string;
    precio: number;
    descripcion: string;
    condicion: CondicionProducto;
    barrio: string;
    imagenPrincipal: string;
    galeria?: string[];
    vendedor: Usuario;
    modeloAnio: number;
    cilindrajeCc: number;
    kilometraje: number;
    soatVigente: boolean;
    tecnomecanicaVigente: boolean;
  }) {
    super({ ...params, categoria: 'Motos' });
    this.modeloAnio = params.modeloAnio;
    this.cilindrajeCc = params.cilindrajeCc;
    this.kilometraje = params.kilometraje;
    this.soatVigente = params.soatVigente;
    this.tecnomecanicaVigente = params.tecnomecanicaVigente;
  }

  public override validarDatos(): string[] {
    const errores = super.validarDatos();
    const anioActual = new Date().getFullYear() + 1;
    if (this.modeloAnio < 1980 || this.modeloAnio > anioActual) {
      errores.push('El año modelo de la motocicleta no es válido.');
    }
    if (this.cilindrajeCc <= 0) {
      errores.push('El cilindraje (cc) debe ser mayor a cero.');
    }
    if (this.kilometraje < 0) {
      errores.push('El kilometraje no puede ser negativo.');
    }
    return errores;
  }

  public override obtenerResumen(): string {
    const docs = this.soatVigente && this.tecnomecanicaVigente ? 'Documentos al día' : 'Revisar vigencia SOAT/Tecno';
    return `${this.titulo} | Modelo ${this.modeloAnio} | ${this.cilindrajeCc} cc | ${this.kilometraje.toLocaleString('es-CO')} km | ${docs}`;
  }

  public override toDatabaseRow(): Record<string, unknown> {
    const fichaTecnica = [
      `Modelo: ${this.modeloAnio}`,
      `Cilindraje: ${this.cilindrajeCc} cc`,
      `Kilometraje: ${this.kilometraje.toLocaleString('es-CO')} km`,
      `SOAT vigente: ${this.soatVigente ? 'Sí' : 'No'}`,
      `Tecnomecánica vigente: ${this.tecnomecanicaVigente ? 'Sí' : 'No'}`,
    ].join(' · ');

    const base = super.toDatabaseRow();
    return {
      ...base,
      description: `${fichaTecnica}\n\n${this.descripcion}`,
    };
  }
}

export class ResenaVendedor {
  constructor(
    private readonly sellerId: string,
    private readonly sellerName: string,
    private readonly reviewerName: string,
    private readonly rating: number,
    private readonly comment: string
  ) {}

  public esValida(): boolean {
    return this.rating >= 1 && this.rating <= 5 && this.comment.trim().length > 0;
  }

  public toDatabaseRow(): Record<string, unknown> {
    return {
      seller_id: this.sellerId,
      seller_name: this.sellerName,
      reviewer_name: this.reviewerName.trim() || 'Vecino de Puerto Boyacá',
      rating: this.rating,
      comment: this.comment.trim(),
    };
  }
}

export class ServicioMarketplace {
  public async registrarPublicacion(publicacion: IPublicable): Promise<string> {
    const errores = publicacion.validarDatos();
    if (errores.length > 0) {
      throw new Error(errores.join(' '));
    }
    const { data, error } = await supabase
      .from('listings')
      .insert([publicacion.toDatabaseRow()])
      .select('id')
      .single();

    if (error) throw new Error(error.message);
    return String(data.id);
  }

  public async cambiarEstadoPublicacion(id: string, estado: EstadoPublicacion): Promise<void> {
    const { error } = await supabase
      .from('listings')
      .update({ status: estado })
      .eq('id', id);

    if (error) throw new Error(error.message);
  }

  public async registrarResena(resena: ResenaVendedor): Promise<void> {
    if (!resena.esValida()) {
      throw new Error('La calificación debe estar entre 1 y 5 estrellas e incluir un comentario.');
    }
    const { error } = await supabase
      .from('seller_reviews')
      .insert([resena.toDatabaseRow()]);

    if (error) throw new Error(error.message);
  }
}