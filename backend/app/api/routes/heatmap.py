import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.models.diagnostic import Diagnostic
from app.models.process import Process
from app.models.process_step import ProcessStep
from app.models.step_person import StepPerson
from app.models.user import User

router = APIRouter(tags=["heatmap"])


@router.get("/diagnostics/{diagnostic_id}/heatmap")
def get_heatmap(diagnostic_id: uuid.UUID, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    """
    Devuelve matriz personas × tareas con horas/semana.
    Estructura: { persons: [...], tasks: [...], matrix: [[horas,...]] }
    """
    processes = db.query(Process).filter(Process.diagnostic_id == diagnostic_id).all()

    persons_map: dict[str, dict] = {}
    tasks: list[dict] = []
    cells: list[dict] = []

    for process in processes:
        for step in process.steps:
            task_key = str(step.id)
            tasks.append({
                "id": task_key,
                "name": step.name,
                "process_name": process.name,
                "is_bottleneck": step.is_bottleneck,
                "is_single_point_of_failure": step.is_single_point_of_failure,
                "is_error_prone": step.is_error_prone,
                "to_be_is_automated": step.to_be_is_automated,
                "to_be_is_eliminated": step.to_be_is_eliminated,
            })
            for person in step.persons:
                # Usar ID como clave única para evitar fusión de personas homónimas en procesos distintos
                person_key = str(person.id)
                if person_key not in persons_map:
                    persons_map[person_key] = {
                        "key": person_key,
                        "name": person.person_name,
                        "role": person.person_role,
                        "hourly_cost": float(person.hourly_cost or 0),
                        "is_only_person": person.is_only_person,
                        "total_hours_week": 0.0,
                    }
                hours = float(person.hours_week_on_step or 0)
                persons_map[person_key]["total_hours_week"] += hours
                cells.append({
                    "person_key": person_key,
                    "task_id": task_key,
                    "hours_week": hours,
                })

    persons = list(persons_map.values())

    # Calcular % automatizable por persona
    for p in persons:
        automatable_hours = sum(
            c["hours_week"]
            for c in cells
            if c["person_key"] == p["key"]
            and any(
                t["id"] == c["task_id"] and (t["to_be_is_automated"] or t["to_be_is_eliminated"])
                for t in tasks
            )
        )
        raw_pct = (automatable_hours / p["total_hours_week"] * 100) if p["total_hours_week"] else 0
        p["automatable_percent"] = round(min(raw_pct, 100.0), 1)

    return {
        "persons": persons,
        "tasks": tasks,
        "cells": cells,
    }
