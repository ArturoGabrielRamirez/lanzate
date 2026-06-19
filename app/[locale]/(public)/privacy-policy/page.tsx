import { FileText } from 'lucide-react';

import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';

/**
 * Privacy Policy Page
 *
 * Public page displaying Lanzate's full Privacy Policy.
 * Content is fetched from the database when an admin has published it;
 * falls back to the complete static content otherwise.
 *
 * Layout: two-column on large screens — sticky sidebar TOC on the left
 * and scrollable content on the right.
 */
export default async function PrivacyPolicyPage() {
    const legalContent = await getLegalContentService('PRIVACY');

    if (legalContent?.content) {
        return (
            <section className="container mx-auto px-4 pt-20 md:pt-24 w-full">
                <div className="text-left flex flex-col gap-8">
                    <div>
                        <div className="flex items-center gap-2 text-primary">
                            <FileText />
                            <h2 className="text-2xl font-bold font-oswald">POLÍTICA DE PRIVACIDAD</h2>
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
                        <h2 className="text-2xl font-bold font-oswald">POLÍTICA DE PRIVACIDAD</h2>
                    </div>
                    <p className="text-muted-foreground font-quattrocento">
                        Última actualización: <strong>30 de octubre de 2025</strong>
                    </p>
                </div>

                <div className="mb-8">
                    <h2 className="text-2xl font-bold mb-4">INTRODUCCIÓN</h2>
                    <div className="mb-4">
                        <p className="text-sm leading-relaxed mb-4">
                            Lanzate (&quot;nosotros&quot;, &quot;nuestro&quot;, &quot;la Empresa&quot;) respeta tu privacidad y está comprometida con la protección de tus datos personales conforme a la Ley 25.326 de Protección de Datos Personales de la República Argentina y sus normas complementarias.
                        </p>
                        <p className="text-sm leading-relaxed mb-4">
                            Somos Lanzate, con domicilio legal en Las Palmas 735, Atlántida, Santa Clara del Mar, Buenos Aires 7609, Argentina. Operamos el sitio web <a href="https://www.lanzate.app" className="text-blue-600 hover:text-blue-800 underline">https://www.lanzate.app</a> y la aplicación móvil Lanzate App.
                        </p>
                        <p className="text-sm leading-relaxed mb-4">
                            Esta Política de Privacidad te informa sobre cómo recolectamos, usamos, compartimos y protegemos tu información personal cuando usás nuestros servicios. También te explica tus derechos como titular de datos personales según la legislación argentina vigente.
                        </p>
                        <p className="text-sm leading-relaxed mb-6">
                            Si tenés alguna pregunta sobre esta Política de Privacidad o querés ejercer tus derechos, podés contactarnos usando los datos que aparecen al final de este documento.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-8">
                    <div className="md:sticky md:top-20 self-start mb-8 lg:mb-0">
                        <h2 className="text-2xl font-bold mb-6">ÍNDICE</h2>
                        <div className="space-y-2 text-sm">
                            <div><a href="#informacion-importante" className="text-blue-600 hover:text-blue-800 underline">1. INFORMACIÓN IMPORTANTE Y RESPONSABLE</a></div>
                            <div><a href="#datos-recolectados" className="text-blue-600 hover:text-blue-800 underline">2. DATOS PERSONALES QUE RECOLECTAMOS</a></div>
                            <div><a href="#como-recolectamos" className="text-blue-600 hover:text-blue-800 underline">3. CÓMO RECOLECTAMOS TUS DATOS</a></div>
                            <div><a href="#como-usamos" className="text-blue-600 hover:text-blue-800 underline">4. CÓMO USAMOS TUS DATOS PERSONALES</a></div>
                            <div><a href="#compartir-datos" className="text-blue-600 hover:text-blue-800 underline">5. COMPARTIR TUS DATOS PERSONALES</a></div>
                            <div><a href="#integraciones-terceros" className="text-blue-600 hover:text-blue-800 underline">6. INTEGRACIONES CON TERCEROS</a></div>
                            <div><a href="#transferencias" className="text-blue-600 hover:text-blue-800 underline">7. TRANSFERENCIAS INTERNACIONALES</a></div>
                            <div><a href="#seguridad" className="text-blue-600 hover:text-blue-800 underline">8. SEGURIDAD DE LOS DATOS</a></div>
                            <div><a href="#retencion" className="text-blue-600 hover:text-blue-800 underline">9. RETENCIÓN DE DATOS</a></div>
                            <div><a href="#tus-derechos" className="text-blue-600 hover:text-blue-800 underline">10. TUS DERECHOS COMO TITULAR</a></div>
                            <div><a href="#cookies" className="text-blue-600 hover:text-blue-800 underline">11. COOKIES Y TECNOLOGÍAS SIMILARES</a></div>
                            <div><a href="#menores" className="text-blue-600 hover:text-blue-800 underline">12. PRIVACIDAD DE MENORES</a></div>
                            <div><a href="#cambios" className="text-blue-600 hover:text-blue-800 underline">13. CAMBIOS A ESTA POLÍTICA</a></div>
                            <div><a href="#contacto" className="text-blue-600 hover:text-blue-800 underline">14. CONTACTO</a></div>
                        </div>
                    </div>

                    <div className="pb-16">
                        <section id="informacion-importante" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">1. INFORMACIÓN IMPORTANTE Y RESPONSABLE</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <h3 className="text-lg font-bold mb-3">Responsable del Tratamiento</h3>
                                <p>Lanzate es el responsable del tratamiento de tus datos personales conforme a la Ley 25.326 y las Disposiciones de la Dirección Nacional de Protección de Datos Personales (DNPDP).</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Datos de Contacto</h3>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary">
                                    <p><strong>Razón Social:</strong> Lanzate</p>
                                    <p><strong>Correo electrónico:</strong> info@lanzate.app</p>
                                    <p><strong>Domicilio Legal:</strong> Las Palmas 735, Atlántida, Santa Clara del Mar, Buenos Aires 7609, Argentina</p>
                                    <p><strong>Teléfono:</strong> +54 9 11 3506-9709</p>
                                    <p><strong>Responsable de Protección de Datos:</strong> info@lanzate.app</p>
                                </div>
                                <p className="mt-4">Tenés derecho a presentar una denuncia ante la Dirección Nacional de Protección de Datos Personales (DNPDP), ubicada en Sarmiento 1118, Piso 5º, C.A.B.A., o a través de su sitio web <a href="https://www.argentina.gob.ar/aaip" className="text-blue-600 hover:text-blue-800 underline">www.argentina.gob.ar/aaip</a>. Sin embargo, te agradeceríamos que nos contactes primero.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Finalidad de esta Política</h3>
                                <p>Esta Política de Privacidad te explica cómo Lanzate recolecta y procesa tu información personal cuando te registrás en nuestra plataforma, usás nuestros servicios de gestión de tiendas, te conectás mediante redes sociales, realizás pagos a través de Mercado Pago, o navegás por nuestro sitio web o aplicación móvil.</p>
                                <p>Este sitio web y aplicación móvil están dirigidos a personas mayores de 18 años. No recolectamos intencionalmente datos de menores de edad.</p>
                            </div>
                        </section>

                        <section id="datos-recolectados" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">2. DATOS PERSONALES QUE RECOLECTAMOS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Conforme a la Ley 25.326, recolectamos solo aquellos datos personales que sean necesarios para cumplir con la finalidad de nuestros servicios. Podemos recolectar, usar, almacenar y transferir las siguientes categorías de datos personales:</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Datos de Identidad</h3>
                                <p>Incluyen nombre, apellido, DNI/CUIL/CUIT, fecha de nacimiento, sexo, imagen de perfil.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Datos de Contacto</h3>
                                <p>Incluyen dirección postal, dirección de facturación, correo electrónico y números de teléfono.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Datos Financieros</h3>
                                <p>Incluyen datos de cuentas bancarias, CBU/CVU, información de Mercado Pago. <strong>Importante:</strong> No almacenamos datos completos de tarjetas; estos son procesados directamente por los proveedores de pago.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Datos Transaccionales</h3>
                                <p>Incluyen detalles sobre pagos realizados, productos y servicios adquiridos o vendidos, historial de transacciones, facturación.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Datos Técnicos</h3>
                                <p>Incluyen dirección IP, datos de inicio de sesión, tipo y versión de navegador, sistema operativo y plataforma.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Datos de Perfil</h3>
                                <p>Incluyen tu nombre de usuario y contraseña, compras o pedidos realizados, preferencias e intereses.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Datos de Uso</h3>
                                <p>Incluyen información sobre cómo usás nuestro sitio web, productos y servicios.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Datos Comerciales</h3>
                                <p>Si operás una tienda o subtienda: inventario de productos, gestión de stock, información de empleados (con su consentimiento), datos de ventas, reportes comerciales.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Datos de Redes Sociales</h3>
                                <p>Si te conectás mediante Google, Facebook, Instagram o X: nombre de usuario, correo electrónico, foto de perfil (según los permisos que otorgues).</p>
                                <p className="mt-6"><strong>No recolectamos Datos Sensibles</strong> (origen racial o étnico, opiniones políticas, convicciones religiosas, afiliación sindical, información sobre salud, vida sexual u orientación sexual) salvo que sea estrictamente necesario y contemos con tu consentimiento explícito.</p>
                            </div>
                        </section>

                        <section id="como-recolectamos" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">3. CÓMO RECOLECTAMOS TUS DATOS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <h3 className="text-lg font-bold mb-3">Interacciones Directas</h3>
                                <p>Nos podés proporcionar tus datos completando formularios o comunicándote con nosotros cuando te registrás en nuestra plataforma, creás una tienda o subtienda, cargás productos, realizás o recibís pagos, o nos contactás.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Tecnologías Automatizadas</h3>
                                <p>Al interactuar con nuestro sitio web y aplicación móvil, recolectamos automáticamente Datos Técnicos sobre tu equipo, acciones de navegación y patrones de uso mediante cookies, registros del servidor y otras tecnologías similares.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Inicio de Sesión con Redes Sociales</h3>
                                <p>Si elegís iniciar sesión mediante Google, Facebook, Instagram o X, recibiremos la información que hayas autorizado compartir: nombre y apellido, dirección de correo electrónico, foto de perfil e información pública de tu perfil.</p>
                            </div>
                        </section>

                        <section id="como-usamos" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">4. CÓMO USAMOS TUS DATOS PERSONALES</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Solo usaremos tus datos personales cuando la ley argentina nos lo permita. Conforme al Artículo 5 de la Ley 25.326, requerimos tu consentimiento previo, informado y libre para el tratamiento de tus datos, excepto en los casos previstos por la ley.</p>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Finalidad:</strong> Registrarte como usuario</p>
                                    <p><strong>Datos usados:</strong> Identidad, Contacto</p>
                                    <p><strong>Base legal:</strong> Ejecución del contrato</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Finalidad:</strong> Crear y gestionar tu tienda/subtienda</p>
                                    <p><strong>Datos usados:</strong> Identidad, Contacto, Comerciales, Datos de Empleados</p>
                                    <p><strong>Base legal:</strong> Ejecución del contrato, Consentimiento</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Finalidad:</strong> Procesar pagos y transacciones (mediante Mercado Pago)</p>
                                    <p><strong>Datos usados:</strong> Identidad, Contacto, Financieros, Transaccionales</p>
                                    <p><strong>Base legal:</strong> Ejecución del contrato, Obligación legal</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Finalidad:</strong> Enviarte comunicaciones comerciales (solo con tu consentimiento)</p>
                                    <p><strong>Datos usados:</strong> Identidad, Contacto, Marketing</p>
                                    <p><strong>Base legal:</strong> Consentimiento (podés retirarlo en cualquier momento)</p>
                                </div>
                                <p className="mt-4">Te enviaremos comunicaciones comerciales solo si nos diste tu consentimiento explícito. Podés retirar tu consentimiento en cualquier momento usando el enlace de &quot;darme de baja&quot; en los correos electrónicos.</p>
                            </div>
                        </section>

                        <section id="compartir-datos" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">5. COMPARTIR TUS DATOS PERSONALES</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Podemos compartir tus datos personales con las siguientes categorías de terceros:</p>
                                <h3 className="text-lg font-bold mb-3">Terceros Externos — Proveedores de Servicios</h3>
                                <ul className="list-disc ml-6 space-y-2">
                                    <li><strong>Mercado Pago:</strong> Para procesar pagos y transacciones.</li>
                                    <li><strong>Proveedores de hosting y servidores:</strong> Para almacenar y procesar tu información de manera segura.</li>
                                    <li><strong>Proveedores de servicios de análisis:</strong> Como Google Analytics.</li>
                                    <li><strong>Proveedores de servicios de email:</strong> Para enviarte comunicaciones autorizadas.</li>
                                </ul>
                                <h3 className="text-lg font-bold mb-3 mt-6">Autoridades Gubernamentales</h3>
                                <p>Podemos compartir tus datos con autoridades gubernamentales argentinas cuando sea requerido por ley (ARCA, otros organismos de control) o sea necesario para prevenir fraude.</p>
                                <p className="mt-4"><strong>Importante:</strong> Requerimos a todos los terceros que respeten la seguridad de tus datos personales y que los traten conforme a la ley argentina.</p>
                            </div>
                        </section>

                        <section id="integraciones-terceros" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">6. INTEGRACIONES CON TERCEROS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <h3 className="text-lg font-bold mb-3">Mercado Pago</h3>
                                <p>Usamos Mercado Pago como procesador de pagos. No almacenamos datos completos de tarjetas de crédito/débito. Mercado Pago tiene su propia Política de Privacidad que deberías revisar.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Login Social (Google, Facebook, Instagram, X)</h3>
                                <p>Solo accedemos a la información que vos autorizás compartir. Podés revisar y modificar los permisos en cualquier momento desde tu cuenta de la red social.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Google Analytics y Servicios de Análisis</h3>
                                <p>Estas herramientas pueden usar cookies y tecnologías similares. Recolectan información sobre tu uso de la plataforma de forma anónima o pseudónima. Podés desactivarlas ajustando la configuración de cookies.</p>
                                <p className="mt-4"><strong>Responsabilidad sobre Integraciones:</strong> No somos responsables por las prácticas de privacidad de estos terceros. Te recomendamos que revises sus políticas de privacidad antes de usar sus servicios.</p>
                            </div>
                        </section>

                        <section id="transferencias" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">7. TRANSFERENCIAS INTERNACIONALES</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Algunos de nuestros proveedores de servicios están ubicados fuera de Argentina. Conforme al Artículo 12 de la Ley 25.326 y la Disposición DNPDP 60/2016, cuando transferimos datos personales fuera de Argentina, aseguramos que el país de destino proporcione un nivel de protección adecuado, se implementen cláusulas contractuales apropiadas, y se obtenga tu consentimiento explícito cuando sea necesario.</p>
                                <p>Algunos de nuestros proveedores (como Google, Facebook, X) están basados en Estados Unidos. Para estas transferencias utilizamos cláusulas contractuales estándar aprobadas.</p>
                            </div>
                        </section>

                        <section id="seguridad" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">8. SEGURIDAD DE LOS DATOS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Conforme al Artículo 9 de la Ley 25.326, implementamos medidas técnicas y organizativas apropiadas para proteger tus datos personales contra pérdida accidental, uso no autorizado, acceso, alteración o divulgación.</p>
                                <h3 className="text-lg font-bold mb-3">Medidas de Seguridad Técnicas</h3>
                                <ul className="list-disc ml-6 space-y-2">
                                    <li>Encriptación de datos en tránsito (SSL/TLS)</li>
                                    <li>Encriptación de datos sensibles en reposo</li>
                                    <li>Firewalls y sistemas de detección de intrusiones</li>
                                    <li>Autenticación de dos factores disponible</li>
                                    <li>Backups regulares y seguros</li>
                                    <li>Monitoreo continuo de seguridad</li>
                                </ul>
                                <h3 className="text-lg font-bold mb-3 mt-6">Notificación de Brechas de Seguridad</h3>
                                <p>En caso de una brecha de seguridad que afecte tus datos personales, te notificaremos dentro de las 72 horas de tomar conocimiento del incidente.</p>
                            </div>
                        </section>

                        <section id="retencion" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">9. RETENCIÓN DE DATOS</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Solo retendremos tus datos personales durante el tiempo necesario para cumplir con las finalidades para las cuales fueron recolectados.</p>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Datos de cuenta activa:</strong> Mientras tu cuenta esté activa</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Datos transaccionales y de facturación:</strong> 10 años desde la última transacción (requisito legal de ARCA)</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Datos de marketing:</strong> Hasta que retires tu consentimiento o 2 años de inactividad</p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-4">
                                    <p><strong>Cuenta cerrada:</strong> 90 días después del cierre (salvo obligaciones legales de retención)</p>
                                </div>
                            </div>
                        </section>

                        <section id="tus-derechos" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">10. TUS DERECHOS COMO TITULAR</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Conforme a la Ley 25.326, tenés los siguientes derechos respecto a tus datos personales:</p>
                                <h3 className="text-lg font-bold mb-3">Derecho de Acceso</h3>
                                <p>Tenés derecho a solicitar y obtener información sobre qué datos personales tuyos estamos procesando. Este derecho lo podés ejercer de forma gratuita cada 6 meses.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Derecho de Rectificación</h3>
                                <p>Tenés derecho a solicitar la corrección de datos inexactos o desactualizados. Podés actualizar muchos de tus datos directamente desde tu perfil.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Derecho de Supresión (&quot;Derecho al Olvido&quot;)</h3>
                                <p>Tenés derecho a solicitar la eliminación de tus datos personales cuando ya no sean necesarios para las finalidades para las cuales fueron recolectados.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Derecho de Oposición</h3>
                                <p>Tenés derecho a oponerte al tratamiento de tus datos personales en cualquier momento, particularmente cuando usamos tus datos con fines de marketing directo.</p>
                                <h3 className="text-lg font-bold mb-3 mt-6">Cómo Ejercer tus Derechos</h3>
                                <p>Para ejercer cualquiera de estos derechos, podés enviar un correo electrónico a: <strong>info@lanzate.app</strong>. Intentaremos responder a todas las solicitudes legítimas dentro de los 10 días hábiles.</p>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-2">
                                    <p><strong>Dirección Nacional de Protección de Datos Personales</strong></p>
                                    <p>Agencia de Acceso a la Información Pública</p>
                                    <p>Av. Pte. Gral. Julio A. Roca 710, Piso 3º</p>
                                    <p>C1067ABP - Ciudad Autónoma de Buenos Aires</p>
                                    <p>Tel: 0800-222-DATOS (3286)</p>
                                    <p>Web: <a href="https://www.argentina.gob.ar/aaip" className="text-blue-600 hover:text-blue-800 underline">www.argentina.gob.ar/aaip</a></p>
                                </div>
                            </div>
                        </section>

                        <section id="cookies" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">11. COOKIES Y TECNOLOGÍAS SIMILARES</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Nuestro sitio web y aplicación utilizan cookies y tecnologías similares para mejorar tu experiencia, personalizar contenido y analizar cómo se usan nuestros servicios.</p>
                                <h3 className="text-lg font-bold mb-3">Tipos de Cookies que Usamos</h3>
                                <p><strong>Cookies Estrictamente Necesarias:</strong> Son esenciales para el funcionamiento. No requieren tu consentimiento según la normativa argentina.</p>
                                <p className="mt-2"><strong>Cookies de Rendimiento/Analíticas:</strong> Nos permiten contar el número de visitantes y ver cómo se mueven por nuestro sitio. Requieren tu consentimiento.</p>
                                <p className="mt-2"><strong>Cookies de Funcionalidad:</strong> Nos permiten reconocerte cuando volvés a nuestro sitio y recordar tus preferencias. Requieren tu consentimiento.</p>
                                <p className="mt-2"><strong>Cookies de Publicidad/Marketing:</strong> Registran tu visita para hacer que la publicidad sea más relevante. Requieren tu consentimiento.</p>
                                <p className="mt-4">Para más información sobre nuestro uso de cookies, por favor revisá nuestra <a href="/cookies" className="text-blue-600 hover:text-blue-800 underline">Política de Cookies</a>.</p>
                            </div>
                        </section>

                        <section id="menores" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">12. PRIVACIDAD DE MENORES</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Nuestros servicios están dirigidos a personas mayores de 18 años. Conforme a la Ley 25.326, no recolectamos intencionalmente datos personales de menores de 18 años sin el consentimiento de sus padres o tutores legales.</p>
                                <p>Si sos menor de 18 años, <strong>no uses nuestros servicios</strong> sin el consentimiento y supervisión de tus padres o tutores legales.</p>
                                <p>Si sos padre, madre o tutor legal y descubrís que tu hijo/a menor de 18 años nos proporcionó datos personales sin tu consentimiento, por favor contactanos inmediatamente.</p>
                            </div>
                        </section>

                        <section id="cambios" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">13. CAMBIOS A ESTA POLÍTICA</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Podemos actualizar nuestra Política de Privacidad periódicamente para reflejar cambios en nuestras prácticas, en la legislación, o por otros motivos operativos, legales o regulatorios.</p>
                                <p>Te notificaremos sobre cualquier cambio publicando la nueva Política de Privacidad en esta página y actualizando la fecha de &quot;Última actualización&quot; en la parte superior. Para cambios significativos, también te notificaremos por correo electrónico.</p>
                                <p><strong>Tu consentimiento:</strong> Al continuar usando nuestros servicios después de que los cambios entren en vigencia, estás aceptando la Política de Privacidad revisada.</p>
                            </div>
                        </section>

                        <section id="contacto" className="mb-8">
                            <h2 className="text-xl font-bold mb-4">14. CONTACTO</h2>
                            <div className="text-sm leading-relaxed space-y-4">
                                <p>Si tenés alguna pregunta sobre esta Política de Privacidad o querés ejercer tus derechos, por favor contactanos:</p>
                                <div className="bg-accent text-accent-foreground p-6 rounded-lg border-2 border-primary">
                                    <p className="font-bold text-lg mb-3">Lanzate</p>
                                    <p><strong>Domicilio Legal:</strong></p>
                                    <p>Las Palmas 735</p>
                                    <p>Atlántida, Santa Clara del Mar</p>
                                    <p>Buenos Aires, CP 7609</p>
                                    <p>República Argentina</p>
                                    <p className="mt-4"><strong>Contacto:</strong></p>
                                    <p>Teléfono: +54 9 11 3506-9709</p>
                                    <p>Email: <a href="mailto:info@lanzate.app" className="text-blue-600 hover:text-blue-800 underline">info@lanzate.app</a></p>
                                    <p>Sitio Web: <a href="https://www.lanzate.app" className="text-blue-600 hover:text-blue-800 underline">https://www.lanzate.app</a></p>
                                    <p className="mt-4"><strong>Responsable de Protección de Datos:</strong></p>
                                    <p>Email: <a href="mailto:info@lanzate.app" className="text-blue-600 hover:text-blue-800 underline">info@lanzate.app</a></p>
                                </div>
                                <div className="bg-accent text-accent-foreground p-4 rounded-lg border border-primary mt-6">
                                    <p className="font-bold mb-2">Horario de Atención:</p>
                                    <p>Lunes a Viernes de 9:00 a 18:00 hs (hora de Argentina)</p>
                                    <p className="text-xs mt-2">Tiempo de respuesta estimado: 10 días hábiles</p>
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
            </div>
        </section>
    );
}
