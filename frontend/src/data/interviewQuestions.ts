export type InterviewType = 'executive' | 'operative' | 'validation'

export interface QuestionCategory {
  category: string
  questions: string[]
}

export const QUESTION_GUIDES: Record<InterviewType, QuestionCategory[]> = {
  executive: [
    {
      category: 'Estrategia y Visión',
      questions: [
        '¿Cuáles son los 3 principales cuellos de botella que frenan el crecimiento?',
        '¿En qué áreas operativas gasta más dinero del que debería?',
        '¿Qué proceso, si se automatizara mañana, cambiaría más la empresa?',
        '¿Cuántas personas dedican más del 50% de su tiempo a trabajo manual repetitivo?',
        '¿Si la empresa creciera un 50%, qué procesos colapsan primero?',
      ],
    },
    {
      category: 'Costes y ROI',
      questions: [
        '¿Cuánto cuesta un error operativo típico en tiempo y dinero?',
        '¿Ha calculado el coste real de sus procesos manuales clave?',
        '¿Qué inversión en tecnología considera razonable si el retorno es en menos de 12 meses?',
        '¿Cuáles son sus benchmarks de coste operativo vs. competidores del sector?',
      ],
    },
    {
      category: 'Tecnología',
      questions: [
        '¿Qué herramientas usan actualmente y cuáles sienten que se les han quedado pequeñas?',
        '¿Qué sistemas no se comunican entre sí y obligan a reentrada manual de datos?',
        '¿Han intentado automatizar antes? ¿Qué resultado tuvo?',
        '¿Cuánto tiempo dedica el equipo a exportar a Excel para hacer cosas que el sistema no puede?',
      ],
    },
    {
      category: 'Personas y Cambio',
      questions: [
        '¿Quién es el dueño de cada proceso crítico? ¿Qué pasa cuando esa persona falta?',
        '¿Cómo describiría la resistencia al cambio en su equipo?',
        '¿Qué tiene que pasar para que digan que este proyecto fue un éxito?',
      ],
    },
    {
      category: 'Oportunidades e Ingresos',
      questions: [
        '¿Qué ingresos están dejando escapar por falta de seguimiento o capacidad?',
        '¿Hay clientes o contratos que se pierden por tiempos de respuesta lentos?',
        '¿Si tuviera el doble de recursos operativos, qué haría diferente?',
        '¿Qué descuentos o concesiones hace el equipo sin sistema de control?',
      ],
    },
  ],

  operative: [
    {
      category: 'Procesos',
      questions: [
        '¿Puede describir paso a paso cómo realiza este proceso de principio a fin?',
        '¿En qué paso pierde más tiempo? ¿Por qué ocurre?',
        '¿Con qué frecuencia hay que repetir pasos por errores o información incompleta?',
        '¿Cuántas horas a la semana dedica a tareas que considera trabajo de relleno?',
        '¿Qué haría diferente si tuviera libertad para rediseñar el proceso desde cero?',
      ],
    },
    {
      category: 'Tecnología',
      questions: [
        '¿En qué sistemas introduce los mismos datos más de una vez?',
        '¿Qué hace cuando los sistemas no tienen la información que necesita?',
        '¿Qué herramientas usa a diario y cuáles le frustran más?',
        '¿Con qué frecuencia necesita exportar a Excel para hacer algo que el sistema no puede?',
      ],
    },
    {
      category: 'Errores y Calidad',
      questions: [
        '¿Cuántos errores o incidencias aparecen al mes en su área? ¿Cuánto tarda en resolverlos?',
        '¿Cuál es el origen más frecuente de los errores: información incorrecta, pasos saltados o comunicación?',
        '¿Qué controles de calidad hace manualmente que podrían automatizarse?',
        '¿Qué pasa cuando se detecta un error? ¿Quién lo corrige y cuánto tarda?',
      ],
    },
    {
      category: 'Personas',
      questions: [
        '¿Hay tareas que solo usted sabe hacer? ¿Qué pasa cuando está de vacaciones?',
        '¿Cómo coordina el trabajo con otros departamentos? ¿Dónde se pierden cosas?',
        '¿Cuántas personas participan en este proceso y cuántas horas dedica cada una?',
      ],
    },
    {
      category: 'Costes y Tiempos',
      questions: [
        '¿Cuánto tiempo dedica a esta tarea? ¿Con qué frecuencia la realiza?',
        '¿Qué recursos (personas, herramientas, tiempo) consume este proceso?',
        '¿Cuánto tarda de media un ciclo completo de este proceso?',
      ],
    },
  ],

  validation: [
    {
      category: 'Confirmación de Datos',
      questions: [
        '¿Los datos recogidos sobre este proceso reflejan la realidad cotidiana?',
        '¿Las cifras de horas y costes identificadas son representativas o hay semanas atípicas?',
        '¿Hay algo importante que no hayamos recogido en las entrevistas anteriores?',
        '¿Los procesos identificados son los que realmente consumen más recursos?',
      ],
    },
    {
      category: 'Priorización',
      questions: [
        '¿De las oportunidades identificadas, cuál resolverías primero y por qué?',
        '¿Hay alguna oportunidad con mucho impacto teórico pero difícil de implementar en la práctica?',
        '¿Qué resistencias internas prevés para cada iniciativa?',
        '¿Cuál de estos cambios generaría más apoyo del equipo?',
      ],
    },
    {
      category: 'Tecnología',
      questions: [
        '¿La solución propuesta encaja con los sistemas actuales?',
        '¿Hay restricciones técnicas o de proveedor que debamos considerar?',
        '¿Quién tendría que involucrarse en la decisión de implementar una nueva herramienta?',
      ],
    },
    {
      category: 'Implementación',
      questions: [
        '¿Cuál es el mejor momento del año para iniciar este tipo de proyecto?',
        '¿Quién sería el responsable interno de liderar el cambio?',
        '¿Qué métricas usarían para medir el éxito en 3 y 6 meses?',
        '¿Qué haría que este proyecto fracasara? ¿Cómo lo prevendrías?',
        '¿Hay áreas que no hemos analizado donde sospechas que hay un problema similar?',
      ],
    },
  ],
}
