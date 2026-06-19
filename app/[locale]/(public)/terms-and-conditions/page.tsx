import { FileText } from 'lucide-react';

import { Link } from '@/i18n/navigation';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';

/**
 * Terms and Conditions Page
 *
 * Public page displaying Lanzate's full Terms and Conditions.
 * Content is fetched from the database when an admin has published it;
 * falls back to the complete static content otherwise.
 *
 * Layout: two-column on large screens — sticky sidebar TOC on the left
 * and scrollable content on the right.
 */
export default async function TermsAndConditionsPage() {
    const legalContent = await getLegalContentService('TERMS');

    if (legalContent?.content) {
        return (
            <section className="container mx-auto px-4 pt-20 md:pt-24 w-full">
                <div className="text-left flex flex-col gap-8">
                    <div>
                        <div className="flex items-center gap-2 text-primary">
                            <FileText />
                            <h2 className="text-2xl font-bold font-oswald">TÉRMINOS Y CONDICIONES</h2>
                        </div>
                        <p className="text-muted-foreground font-quattrocento">
                            Versión publicada: <strong>{legalContent.version}</strong>
                        </p>
                    </div>
                    <div className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed pb-16">
                        {legalContent.content}
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section className="container mx-auto px-4 pt-20 md:pt-24 w-full">
            <div className="text-left flex flex-col gap-8">
                <div>
                    <div className="flex items-center gap-2 text-primary">
                        <FileText />
                        <h2 className="text-2xl font-bold font-oswald">TÉRMINOS Y CONDICIONES</h2>
                    </div>
                    <p className="text-muted-foreground font-quattrocento">
                        Última actualización: <strong>30 de octubre de 2025</strong>
                    </p>
                </div>

                <div className="mb-8">
                    <h2 className="text-2xl font-bold mb-4">ACUERDO CON NUESTROS TÉRMINOS LEGALES</h2>
                    <div className="mb-4">
                        <p className="text-sm leading-relaxed mb-4">
                            Somos Lanzate (&quot;la Empresa&quot;, &quot;nosotros&quot;, &quot;nuestro&quot;), una empresa registrada en Argentina con domicilio en Las Palmas 735, Atlántida, Santa Clara del Mar, Buenos Aires 7609, República Argentina.
                        </p>
                        <p className="text-sm leading-relaxed mb-4">
                            Operamos el sitio web <a href="https://www.lanzate.app" className="text-blue-600 hover:text-blue-800 underline">https://www.lanzate.app</a> (el &quot;Sitio&quot;), la aplicación móvil Lanzate App (la &quot;App&quot;), así como cualquier otro producto y servicio relacionado que haga referencia o se vincule a estos términos legales (los &quot;Términos Legales&quot;) (en conjunto, los &quot;Servicios&quot;).
                        </p>
                        <p className="text-sm leading-relaxed mb-4">
                            Podés contactarnos por teléfono al +54 9 11 3506-9709, por correo electrónico a info@lanzate.app, o por correo postal a Las Palmas 735, Atlántida, Santa Clara del Mar, Buenos Aires 7609, Argentina.
                        </p>
                        <p className="text-sm leading-relaxed mb-4">
                            Estos Términos Legales constituyen un acuerdo legalmente vinculante entre vos, ya sea personalmente o en nombre de una entidad (&quot;vos&quot;, &quot;tu&quot;), y Lanzate, respecto a tu acceso y uso de los Servicios. Al acceder a los Servicios, reconocés que leíste, entendiste y aceptás estar obligado por todos estos Términos Legales. <strong>SI NO ESTÁS DE ACUERDO CON TODOS ESTOS TÉRMINOS LEGALES, ENTONCES TENÉS EXPRESAMENTE PROHIBIDO USAR LOS SERVICIOS Y DEBÉS DISCONTINUAR SU USO INMEDIATAMENTE.</strong>
                        </p>
                        <p className="text-sm leading-relaxed mb-4">
                            Te brindaremos aviso previo de cualquier cambio programado en los Servicios que estés usando. Los Términos Legales modificados entrarán en vigencia al ser publicados o al notificarte por info@lanzate.app, según se indique en el mensaje de correo electrónico. Al continuar usando los Servicios después de la fecha de vigencia de cualquier cambio, aceptás estar obligado por los términos modificados.
                        </p>
                        <p className="text-sm leading-relaxed mb-4">
                            Los Servicios están destinados a usuarios que tengan al menos 18 años de edad. Las personas menores de 18 años no tienen permitido usar o registrarse en los Servicios, conforme a la legislación argentina vigente.
                        </p>
                        <p className="text-sm leading-relaxed mb-6">
                            Te recomendamos que imprimas una copia de estos Términos Legales para tus registros.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-8">
                    <div className="md:sticky md:top-20 self-start mb-8 lg:mb-0">
                        <h2 className="text-2xl font-bold mb-6">ÍNDICE</h2>
                        <div className="space-y-2 text-sm">
                            <div><a href="#servicios" className="text-blue-600 hover:text-blue-800 underline">1. NUESTROS SERVICIOS</a></div>
                            <div><a href="#propiedad-intelectual" className="text-blue-600 hover:text-blue-800 underline">2. DERECHOS DE PROPIEDAD INTELECTUAL</a></div>
                            <div><a href="#representaciones" className="text-blue-600 hover:text-blue-800 underline">3. DECLARACIONES DEL USUARIO</a></div>
                            <div><a href="#registro" className="text-blue-600 hover:text-blue-800 underline">4. REGISTRO DE USUARIO</a></div>
                            <div><a href="#compras" className="text-blue-600 hover:text-blue-800 underline">5. COMPRAS Y PAGO</a></div>
                            <div><a href="#suscripciones" className="text-blue-600 hover:text-blue-800 underline">6. SUSCRIPCIONES</a></div>
                            <div><a href="#actividades-prohibidas" className="text-blue-600 hover:text-blue-800 underline">7. ACTIVIDADES PROHIBIDAS</a></div>
                            <div><a href="#contenido-usuario" className="text-blue-600 hover:text-blue-800 underline">8. CONTRIBUCIONES GENERADAS POR USUARIOS</a></div>
                            <div><a href="#licencia-contribucion" className="text-blue-600 hover:text-blue-800 underline">9. LICENCIA DE CONTRIBUCIÓN</a></div>
                            <div><a href="#resenas" className="text-blue-600 hover:text-blue-800 underline">10. LINEAMIENTOS PARA RESEÑAS</a></div>
                            <div><a href="#app-movil" className="text-blue-600 hover:text-blue-800 underline">11. LICENCIA DE APLICACIÓN MÓVIL</a></div>
                            <div><a href="#redes-sociales" className="text-blue-600 hover:text-blue-800 underline">12. REDES SOCIALES</a></div>
                            <div><a href="#terceros" className="text-blue-600 hover:text-blue-800 underline">13. SITIOS WEB Y CONTENIDO DE TERCEROS</a></div>
                            <div><a href="#gestion" className="text-blue-600 hover:text-blue-800 underline">14. GESTIÓN DE LOS SERVICIOS</a></div>
                            <div><a href="#privacidad" className="text-blue-600 hover:text-blue-800 underline">15. POLÍTICA DE PRIVACIDAD</a></div>
                            <div><a href="#plazo-terminacion" className="text-blue-600 hover:text-blue-800 underline">16. PLAZO Y TERMINACIÓN</a></div>
                            <div><a href="#modificaciones" className="text-blue-600 hover:text-blue-800 underline">17. MODIFICACIONES E INTERRUPCIONES</a></div>
                            <div><a href="#ley-aplicable" className="text-blue-600 hover:text-blue-800 underline">18. LEY APLICABLE</a></div>
                            <div><a href="#resolucion-disputas" className="text-blue-600 hover:text-blue-800 underline">19. RESOLUCIÓN DE DISPUTAS</a></div>
                            <div><a href="#correcciones" className="text-blue-600 hover:text-blue-800 underline">20. CORRECCIONES</a></div>
                            <div><a href="#descargo" className="text-blue-600 hover:text-blue-800 underline">21. DESCARGO DE RESPONSABILIDAD</a></div>
                            <div><a href="#limitaciones" className="text-blue-600 hover:text-blue-800 underline">22. LIMITACIONES DE RESPONSABILIDAD</a></div>
                            <div><a href="#indemnizacion" className="text-blue-600 hover:text-blue-800 underline">23. INDEMNIZACIÓN</a></div>
                            <div><a href="#datos-usuario" className="text-blue-600 hover:text-blue-800 underline">24. DATOS DEL USUARIO</a></div>
                            <div><a href="#comunicaciones-electronicas" className="text-blue-600 hover:text-blue-800 underline">25. COMUNICACIONES, TRANSACCIONES Y FIRMAS ELECTRÓNICAS</a></div>
                            <div><a href="#disposiciones-varias" className="text-blue-600 hover:text-blue-800 underline">26. DISPOSICIONES VARIAS</a></div>
                            <div><a href="#contacto" className="text-blue-600 hover:text-blue-800 underline">27. CONTACTO</a></div>
                        </div>
                    </div>
                    <div className="pb-16">
                        <section id="servicios" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">1. NUESTROS SERVICIOS</h2>
                            <p className="text-sm leading-relaxed mb-4">
                                La información proporcionada al usar los Servicios no está destinada a ser distribuida o usada por ninguna persona o entidad en ninguna jurisdicción o país donde dicha distribución o uso sea contrario a la ley o regulación, o que nos someta a cualquier requisito de registro dentro de dicha jurisdicción o país.
                            </p>
                            <p className="text-sm leading-relaxed">
                                En consecuencia, aquellas personas que elijan acceder a los Servicios desde otras ubicaciones lo hacen por su propia iniciativa y son las únicas responsables del cumplimiento de las leyes locales, si y en la medida en que las leyes locales sean aplicables, incluyendo pero no limitado a la Ley de Defensa del Consumidor N° 24.240 y sus modificatorias.
                            </p>
                        </section>

                        <section id="propiedad-intelectual" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">2. DERECHOS DE PROPIEDAD INTELECTUAL</h2>
                            <h3 className="text-lg font-bold mb-3">Nuestra propiedad intelectual</h3>
                            <div className="space-y-4 text-sm leading-relaxed">
                                <p>Somos el propietario o el licenciatario de todos los derechos de propiedad intelectual en nuestros Servicios, incluyendo todo el código fuente, bases de datos, funcionalidad, software, diseños de sitios web, audio, video, texto, fotografías y gráficos en los Servicios (en conjunto, el &quot;Contenido&quot;), así como las marcas comerciales, marcas de servicio y logotipos contenidos en ellos (las &quot;Marcas&quot;).</p>
                                <p>Nuestro Contenido y Marcas están protegidos por las leyes de derechos de autor y marcas comerciales de la República Argentina (Ley 11.723 de Propiedad Intelectual y Ley 22.362 de Marcas y Designaciones), así como por tratados internacionales de los cuales Argentina es parte.</p>
                                <p>El Contenido y las Marcas se proporcionan en o a través de los Servicios &quot;TAL CUAL&quot; solo para tu uso personal y no comercial o propósito comercial interno.</p>
                            </div>
                            <h3 className="text-lg font-bold mb-3 mt-6">Tu uso de nuestros Servicios</h3>
                            <div className="space-y-4 text-sm leading-relaxed">
                                <p>Sujeto a tu cumplimiento con estos Términos Legales, incluyendo la sección <a href="#actividades-prohibidas" className="text-blue-600 hover:text-blue-800 underline">&quot;ACTIVIDADES PROHIBIDAS&quot;</a> más abajo, te otorgamos una licencia no exclusiva, no transferible y revocable para acceder a los Servicios y descargar o imprimir una copia de cualquier porción del Contenido al que hayas obtenido acceso apropiadamente, únicamente para tu uso personal y no comercial o propósito comercial interno.</p>
                                <p>Excepto como se establece en esta sección o en otro lugar de nuestros Términos Legales, ninguna parte de los Servicios y ningún Contenido o Marcas puede ser copiado, reproducido, agregado, republicado, cargado, publicado, mostrado públicamente, codificado, traducido, transmitido, distribuido, vendido, licenciado o explotado de cualquier otra manera para cualquier propósito comercial, sin nuestro permiso previo por escrito expreso.</p>
                                <p>Nos reservamos todos los derechos que no te otorgamos expresamente en y sobre los Servicios, Contenido y Marcas.</p>
                                <p>Cualquier violación de estos Derechos de Propiedad Intelectual constituirá una violación material de nuestros Términos Legales y tu derecho a usar nuestros Servicios terminará inmediatamente.</p>
                            </div>
                            <h3 className="text-lg font-bold mb-3 mt-6">Tus envíos y contribuciones</h3>
                            <div className="space-y-4 text-sm leading-relaxed">
                                <p><strong>Envíos:</strong> Al enviarnos directamente cualquier pregunta, comentario, sugerencia, idea, feedback u otra información sobre los Servicios (&quot;Envíos&quot;), aceptás cedernos todos los derechos de propiedad intelectual sobre dicho Envío.</p>
                                <p><strong>Contribuciones:</strong> Los Servicios pueden invitarte a chatear, contribuir o participar en blogs, tableros de mensajes, foros en línea y otras funcionalidades durante las cuales podés crear, enviar, publicar, mostrar, transmitir, publicar, distribuir o difundir contenido y materiales a nosotros o a través de los Servicios.</p>
                                <p>Entendés que las Contribuciones pueden ser vistas por otros usuarios de los Servicios y posiblemente a través de sitios web de terceros.</p>
                                <p>Sos el único responsable de tus Envíos y/o Contribuciones y aceptás expresamente reembolsarnos por todas y cada una de las pérdidas que podamos sufrir debido a tu incumplimiento de esta sección, los derechos de propiedad intelectual de cualquier tercero, o la ley aplicable.</p>
                                <p><strong>Podemos eliminar o editar tu Contenido:</strong> Aunque no tenemos obligación de monitorear ninguna Contribución, tendremos el derecho de eliminar o editar cualquier Contribución en cualquier momento sin previo aviso si, en nuestra opinión razonable, consideramos que dichas Contribuciones son dañinas o infringen estos Términos Legales.</p>
                            </div>
                        </section>

                        <section id="representaciones" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">3. DECLARACIONES DEL USUARIO</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Al usar los Servicios, declarás y garantizás que toda la información de registro que envíes será verdadera, precisa, actual y completa; tenés la capacidad legal y aceptás cumplir con estos Términos Legales; no sos menor de 18 años; no accederás a los Servicios a través de medios automatizados o no humanos; no usarás los Servicios para ningún propósito ilegal o no autorizado; y tu uso de los Servicios no violará ninguna ley o regulación aplicable.</p>
                                <p>Si proporcionás cualquier información que sea falsa, inexacta, no actual o incompleta, tenemos el derecho de suspender o terminar tu cuenta y rechazar cualquier uso actual o futuro de los Servicios.</p>
                            </div>
                        </section>

                        <section id="registro" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">4. REGISTRO DE USUARIO</h2>
                            <p className="text-sm leading-relaxed">
                                Es posible que debas registrarte para usar los Servicios. Aceptás mantener tu contraseña confidencial y serás responsable de todo uso de tu cuenta y contraseña. Nos reservamos el derecho de eliminar, reclamar o cambiar un nombre de usuario que selecciones si determinamos, a nuestro exclusivo criterio, que dicho nombre de usuario es inapropiado, obsceno o de otro modo objetable.
                            </p>
                        </section>

                        <section id="compras" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">5. COMPRAS Y PAGO</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Aceptamos las siguientes formas de pago:</p>
                                <ul className="list-disc ml-6 space-y-1">
                                    <li>Visa</li>
                                    <li>Mastercard</li>
                                    <li>American Express</li>
                                    <li>Mercado Pago (próximamente)</li>
                                    <li>Transferencia bancaria</li>
                                </ul>
                                <p>
                                    Aceptás proporcionar información de compra y cuenta actual, completa y precisa para todas las compras realizadas a través de los Servicios. Se agregará el impuesto al valor agregado (IVA) al precio de las compras según lo requiera la legislación argentina. Podemos cambiar los precios en cualquier momento. Todos los pagos serán en Pesos Argentinos (ARS).
                                </p>
                                <p>
                                    Nos reservamos el derecho de rechazar cualquier pedido que realices con nosotros. Podemos, a nuestro exclusivo criterio, limitar o cancelar las cantidades compradas por persona, por hogar o por pedido.
                                </p>
                                <p className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary">
                                    <strong>Facturación:</strong> Conforme a las regulaciones de ARCA, emitiremos la factura electrónica correspondiente por todas las transacciones realizadas. Si necesitás factura tipo A o B, por favor indicalo en tu perfil y proporcioná tu CUIT/CUIL.
                                </p>
                            </div>
                        </section>

                        <section id="suscripciones" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">6. SUSCRIPCIONES</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <h3 className="text-lg font-bold mb-3">Facturación y Renovación</h3>
                                <p>Tu suscripción continuará y se renovará automáticamente a menos que la canceles.</p>
                                <p className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary">
                                    <strong>Importante sobre renovaciones:</strong> Conforme al Artículo 10 bis de la Ley de Defensa del Consumidor (Ley 24.240), te notificaremos con al menos 3 días de anticipación antes de cada renovación automática, indicándote el monto a cobrar y tu derecho a cancelar sin costo.
                                </p>
                                <h3 className="text-lg font-bold mb-3">Prueba Gratuita</h3>
                                <p>Ofrecemos una prueba gratuita a nuevos usuarios que se registren en los Servicios. La cuenta no será cobrada y la suscripción será suspendida hasta que se actualice a una versión paga al final de la prueba gratuita.</p>
                                <h3 className="text-lg font-bold mb-3">Cancelación y Derecho de Arrepentimiento</h3>
                                <p>Podés cancelar tu suscripción en cualquier momento iniciando sesión en tu cuenta o contactándonos.</p>
                                <p className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary">
                                    <strong>Derecho de Arrepentimiento:</strong> Conforme al Artículo 34 de la Ley de Defensa del Consumidor, tenés derecho a arrepentirte de tu compra dentro de los 10 días corridos desde la contratación del servicio, sin necesidad de dar explicaciones y sin costo alguno. Para ejercer este derecho, contactanos a info@lanzate.app.
                                </p>
                                <h3 className="text-lg font-bold mb-3">Cambios de Tarifa</h3>
                                <p>Podemos, de vez en cuando, realizar cambios en la tarifa de suscripción y te comunicaremos cualquier cambio de precio de acuerdo con la ley aplicable. Te notificaremos con al menos 30 días de anticipación sobre cualquier aumento de precio.</p>
                            </div>
                        </section>

                        <section id="actividades-prohibidas" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">7. ACTIVIDADES PROHIBIDAS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>No podés acceder o usar los Servicios para ningún propósito que no sea aquel para el cual hacemos disponibles los Servicios. Como usuario de los Servicios, aceptás no:</p>
                                <ul className="list-disc ml-6 space-y-2">
                                    <li>Recuperar sistemáticamente datos u otro contenido de los Servicios para crear o compilar una colección, compilación, base de datos o directorio sin permiso por escrito nuestro.</li>
                                    <li>Engañar, defraudar o inducir a error a nosotros y a otros usuarios.</li>
                                    <li>Eludir, deshabilitar o interferir de otro modo con las características relacionadas con la seguridad de los Servicios.</li>
                                    <li>Usar los Servicios de manera inconsistente con cualquier ley o regulación aplicable.</li>
                                    <li>Cargar o transmitir virus, troyanos u otro material que interfiera con el uso de los Servicios.</li>
                                    <li>Participar en cualquier uso automatizado del sistema.</li>
                                    <li>Intentar hacerse pasar por otro usuario o persona.</li>
                                    <li>Usar los Servicios como parte de cualquier esfuerzo para competir con nosotros.</li>
                                    <li>Vender o transferir tu perfil.</li>
                                </ul>
                            </div>
                        </section>

                        <section id="contenido-usuario" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">8. CONTRIBUCIONES GENERADAS POR USUARIOS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Los Servicios pueden invitarte a chatear, contribuir o participar en blogs, tableros de mensajes, foros en línea y otras funcionalidades. Al crear o poner a disposición cualquier Contribución, declarás y garantizás que tus Contribuciones no infringen derechos de terceros, no son falsas o engañosas, no son obscenas, violentas o acosadoras, y no violan ninguna ley o regulación aplicable.</p>
                                <p>Cualquier uso de los Servicios que viole lo anterior infringe estos Términos Legales y puede resultar en la terminación o suspensión de tus derechos para usar los Servicios.</p>
                            </div>
                        </section>

                        <section id="licencia-contribucion" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">9. LICENCIA DE CONTRIBUCIÓN</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Al publicar tus Contribuciones en cualquier parte de los Servicios, automáticamente otorgás a nosotros una licencia sin restricciones, ilimitada, irrevocable, perpetua, no exclusiva, transferible, libre de regalías, totalmente pagada y mundial para usar, copiar, reproducir, distribuir, vender, publicar, transmitir, almacenar, mostrar públicamente, reformatear, traducir y explotar tus Contribuciones para cualquier propósito.</p>
                                <p>No afirmamos ninguna propiedad sobre tus Contribuciones. Conservás la propiedad total de todas tus Contribuciones y cualquier derecho de propiedad intelectual asociado.</p>
                            </div>
                        </section>

                        <section id="resenas" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">10. LINEAMIENTOS PARA RESEÑAS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Podemos proporcionarte áreas en los Servicios para dejar reseñas o calificaciones. Al publicar una reseña, debés cumplir con los siguientes criterios: debes tener experiencia de primera mano con la persona/entidad reseñada; tus reseñas no deben contener lenguaje ofensivo, discriminatorio o de acoso; no debes estar afiliado a competidores si publicás reseñas negativas; y no podés publicar declaraciones falsas o engañosas.</p>
                                <p>Podemos aceptar, rechazar o eliminar reseñas a nuestro exclusivo criterio.</p>
                            </div>
                        </section>

                        <section id="app-movil" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">11. LICENCIA DE APLICACIÓN MÓVIL</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <h3 className="text-lg font-bold mb-3">Licencia de uso</h3>
                                <p>Si accedés a los Servicios a través de una aplicación móvil, te otorgamos un derecho revocable, no exclusivo, no transferible y limitado para instalar y usar la aplicación móvil en dispositivos electrónicos de tu propiedad. No debés descompilar, aplicar ingeniería inversa, modificar o crear obras derivadas de la aplicación; violar cualquier ley en relación con tu acceso; eliminar avisos de propiedad; ni usar la aplicación para actividades generadoras de ingresos no autorizadas.</p>
                                <h3 className="text-lg font-bold mb-3">Dispositivos de Apple y Android</h3>
                                <p>Los siguientes términos se aplican cuando usás una aplicación móvil obtenida de Apple Store o Google Play. Somos responsables de proporcionar cualquier servicio de mantenimiento y soporte con respecto a la aplicación móvil. Los Distribuidores de Aplicaciones son terceros beneficiarios de los términos y condiciones de esta licencia de aplicación móvil.</p>
                            </div>
                        </section>

                        <section id="redes-sociales" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">12. REDES SOCIALES</h2>
                            <p className="text-sm leading-relaxed">
                                Como parte de la funcionalidad de los Servicios, podés vincular tu cuenta con cuentas en línea que tengas con proveedores de servicios de terceros. Al concedernos acceso a cualquier Cuenta de Terceros, reconocés y aceptás que podemos acceder, poner a disposición y almacenar cualquier contenido que nos hayas proporcionado y almacenado en tu Cuenta de Terceros.
                            </p>
                        </section>

                        <section id="terceros" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">13. SITIOS WEB Y CONTENIDO DE TERCEROS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Los Servicios pueden contener enlaces a otros sitios web (&quot;Sitios Web de Terceros&quot;) así como artículos, fotografías, texto, gráficos, imágenes, diseños, música, sonido, video, información, aplicaciones, software y otro contenido o elementos pertenecientes o provenientes de terceros (&quot;Contenido de Terceros&quot;). No somos responsables de ningún Sitio Web de Terceros accedido a través de los Servicios.</p>
                                <p className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary">
                                    <strong>Limitación:</strong> No nos hacemos responsables por el contenido, la precisión, la adecuación o las prácticas de privacidad de los Sitios Web de Terceros. El uso de Sitios Web de Terceros y Contenido de Terceros es bajo tu propio riesgo.
                                </p>
                            </div>
                        </section>

                        <section id="gestion" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">14. GESTIÓN DE LOS SERVICIOS</h2>
                            <p className="text-sm leading-relaxed">
                                Nos reservamos el derecho, pero no la obligación, de monitorear los Servicios en busca de violaciones de estos Términos Legales; tomar las acciones legales apropiadas contra cualquier persona que viole la ley o estos Términos Legales; rechazar, restringir el acceso, limitar la disponibilidad o deshabilitar cualquiera de tus Contribuciones; y eliminar de los Servicios todos los archivos y contenido que sean de tamaño excesivo o de alguna manera gravosos para nuestros sistemas.
                            </p>
                        </section>

                        <section id="privacidad" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">15. POLÍTICA DE PRIVACIDAD</h2>
                            <p className="text-sm leading-relaxed">
                                Nos preocupamos por la privacidad de los datos y la seguridad. Por favor, revisá nuestra <Link href="/privacy-policy" className="text-blue-600 hover:text-blue-800 underline">Política de Privacidad</Link>. Al usar los Servicios, aceptás estar obligado por nuestra Política de Privacidad, que se incorpora a estos Términos Legales. Tené en cuenta que los Servicios están alojados en Argentina y en servidores ubicados fuera del territorio argentino.
                            </p>
                        </section>

                        <section id="plazo-terminacion" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">16. PLAZO Y TERMINACIÓN</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Estos Términos Legales permanecerán en plena vigencia y efecto mientras uses los Servicios. NOS RESERVAMOS EL DERECHO DE, A NUESTRO EXCLUSIVO CRITERIO Y SIN AVISO NI RESPONSABILIDAD, DENEGAR EL ACCESO Y EL USO DE LOS SERVICIOS A CUALQUIER PERSONA POR CUALQUIER RAZÓN.</p>
                                <p>Si terminamos o suspendemos tu cuenta por cualquier razón, tenés prohibido registrarte y crear una nueva cuenta bajo tu nombre, un nombre falso o prestado, o el nombre de cualquier tercero.</p>
                            </div>
                        </section>

                        <section id="modificaciones" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">17. MODIFICACIONES E INTERRUPCIONES</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Nos reservamos el derecho de cambiar, modificar o eliminar el contenido de los Servicios en cualquier momento o por cualquier razón a nuestro exclusivo criterio sin previo aviso.</p>
                                <p>No podemos garantizar que los Servicios estarán disponibles en todo momento. Nos reservamos el derecho de cambiar, revisar, actualizar, suspender, discontinuar o modificar de otra manera los Servicios en cualquier momento.</p>
                            </div>
                        </section>

                        <section id="ley-aplicable" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">18. LEY APLICABLE</h2>
                            <div className="text-sm leading-relaxed">
                                <p>Estos Términos Legales y tu uso de los Servicios se rigen e interpretan de acuerdo con las leyes de la República Argentina, aplicables a acuerdos celebrados y a ser ejecutados en su totalidad dentro de la República Argentina.</p>
                            </div>
                        </section>

                        <section id="resolucion-disputas" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">19. RESOLUCIÓN DE DISPUTAS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <h3 className="text-lg font-bold mb-3">Negociaciones Informales</h3>
                                <p>Las Partes acuerdan intentar primero negociar cualquier Disputa informalmente por al menos sesenta (60) días antes de iniciar el arbitraje.</p>
                                <h3 className="text-lg font-bold mb-3">Arbitraje Obligatorio</h3>
                                <p>Cualquier Disputa que no pueda resolverse mediante negociaciones informales será sometida a arbitraje conforme a las reglas del Tribunal de Arbitraje General de la Bolsa de Comercio de Buenos Aires. La sede del arbitraje será la Ciudad Autónoma de Buenos Aires, Argentina.</p>
                                <p className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary">
                                    <strong>Jurisdicción en Argentina:</strong> Las Partes acuerdan someterse a la jurisdicción y competencia exclusiva de los Tribunales Ordinarios de la Ciudad Autónoma de Buenos Aires, Argentina, para cualquier acción legal o procedimiento que no esté sujeto a arbitraje obligatorio.
                                </p>
                            </div>
                        </section>

                        <section id="correcciones" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">20. CORRECCIONES</h2>
                            <p className="text-sm leading-relaxed">
                                Puede haber información en los Servicios que contenga errores tipográficos, inexactitudes u omisiones. Nos reservamos el derecho de corregir cualquier error, inexactitud u omisión y de cambiar o actualizar la información en los Servicios en cualquier momento, sin previo aviso.
                            </p>
                        </section>

                        <section id="descargo" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">21. DESCARGO DE RESPONSABILIDAD</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>LOS SERVICIOS SE PROPORCIONAN TAL CUAL Y SEGÚN DISPONIBILIDAD. ACEPTÁS QUE TU USO DE LOS SERVICIOS SERÁ BAJO TU PROPIO RIESGO. EN LA MÁXIMA MEDIDA PERMITIDA POR LA LEY, RENUNCIAMOS A TODAS LAS GARANTÍAS, EXPRESAS O IMPLÍCITAS.</p>
                                <p>AL IGUAL QUE CON LA COMPRA DE UN PRODUCTO O SERVICIO A TRAVÉS DE CUALQUIER MEDIO O EN CUALQUIER ENTORNO, DEBÉS USAR TU MEJOR JUICIO Y EJERCER PRECAUCIÓN DONDE SEA APROPIADO.</p>
                            </div>
                        </section>

                        <section id="limitaciones" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">22. LIMITACIONES DE RESPONSABILIDAD</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>EN NINGÚN CASO NOSOTROS O NUESTROS DIRECTORES, EMPLEADOS O AGENTES SEREMOS RESPONSABLES ANTE VOS O CUALQUIER TERCERO POR DAÑOS DIRECTOS, INDIRECTOS, CONSECUENTES, EJEMPLARES, INCIDENTALES, ESPECIALES O PUNITIVOS, INCLUIDAS PÉRDIDAS DE GANANCIAS, PÉRDIDAS DE INGRESOS, PÉRDIDA DE DATOS O CUALQUIER OTRO DAÑO QUE SURJA DE TU USO DE LOS SERVICIOS.</p>
                                <p>NUESTRA RESPONSABILIDAD HACIA VOS POR CUALQUIER CAUSA SIEMPRE SE LIMITARÁ A LA CANTIDAD MENOR ENTRE EL MONTO PAGADO POR VOS A NOSOTROS DURANTE EL PERÍODO DE TRES (3) MESES ANTERIOR A CUALQUIER CAUSA DE ACCIÓN QUE SURJA Y $1,000 ARS.</p>
                            </div>
                        </section>

                        <section id="indemnizacion" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">23. INDEMNIZACIÓN</h2>
                            <p className="text-sm leading-relaxed">
                                Aceptás defendernos, indemnizarnos y mantenernos indemnes, incluyendo a nuestras subsidiarias, afiliadas y a todos nuestros respectivos funcionarios, agentes, socios y empleados, de y contra cualquier pérdida, daño, responsabilidad, reclamo o demanda, incluidos honorarios y gastos razonables de abogados, realizados por cualquier tercero debido a o que surja de: (1) tus Contribuciones; (2) el uso de los Servicios; (3) el incumplimiento de estos Términos Legales; (4) cualquier incumplimiento de tus declaraciones y garantías; (5) tu violación de los derechos de un tercero.
                            </p>
                        </section>

                        <section id="datos-usuario" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">24. DATOS DEL USUARIO</h2>
                            <p className="text-sm leading-relaxed">
                                Retendremos ciertos datos que transmitís a los Servicios con el fin de gestionar el rendimiento de los Servicios. Aunque realizamos copias de seguridad de datos de forma rutinaria, sos el único responsable de todos los datos que transmitís. Aceptás que no tendremos ninguna responsabilidad ante vos por cualquier pérdida o corrupción de dichos datos.
                            </p>
                        </section>

                        <section id="comunicaciones-electronicas" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">25. COMUNICACIONES, TRANSACCIONES Y FIRMAS ELECTRÓNICAS</h2>
                            <p className="text-sm leading-relaxed">
                                Las visitas a los Servicios, el envío de correos electrónicos y la cumplimentación de formularios en línea constituyen comunicaciones electrónicas. Aceptás recibir comunicaciones electrónicas y aceptás que todos los acuerdos, avisos, divulgaciones y otras comunicaciones que te proporcionamos electrónicamente satisfacen cualquier requisito legal de que dicha comunicación sea por escrito. POR LA PRESENTE ACEPTÁS EL USO DE FIRMAS ELECTRÓNICAS, CONTRATOS, PEDIDOS Y OTROS REGISTROS.
                            </p>
                        </section>

                        <section id="disposiciones-varias" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">26. DISPOSICIONES VARIAS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Estos Términos Legales y cualquier política o regla operativa publicada por nosotros en los Servicios constituyen el acuerdo y entendimiento completo entre vos y nosotros. Nuestra falta de ejercicio o aplicación de cualquier derecho o disposición de estos Términos Legales no operará como una renuncia a tal derecho o disposición. Podemos ceder cualquiera o todos nuestros derechos y obligaciones a otros en cualquier momento.</p>
                            </div>
                        </section>

                        <section id="contacto" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">27. CONTACTO</h2>
                            <p className="pb-4">
                                Para resolver una queja con respecto a los Servicios o para recibir más información sobre el uso de los Servicios, por favor contáctanos en:
                            </p>
                            <div className="text-sm leading-relaxed space-y-4 bg-accent text-accent-foreground p-4 rounded-lg border border-primary">
                                <p>
                                    <strong>Lanzate</strong><br />
                                    Las Palmas 735, Atlántida, Santa Clara del Mar, Buenos Aires 7609, Argentina<br />
                                    Teléfono: <a href="tel:+5491135069709" className="text-blue-600 hover:text-blue-800 underline">+54 9 11 3506-9709</a><br />
                                    Correo electrónico: <a href="mailto:info@lanzate.app" className="text-blue-600 hover:text-blue-800 underline">info@lanzate.app</a>
                                </p>
                            </div>
                        </section>
                    </div>
                </div>
            </div>
        </section>
    );
}
