import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_session
from src.models.chat import ChatConversation, ChatMessage
from src.schemas.chat import (
    ChatConversationDetail,
    ChatConversationResponse,
    ChatMessageCreate,
    ChatMessageResponse,
    ChatResponse,
)
from src.services.ai_chat import chat as ai_chat
from src.services.ai_chat import generate_title

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("", response_model=ChatResponse)
async def send_message(
    data: ChatMessageCreate,
    session: AsyncSession = Depends(get_session),
):
    # Get or create conversation
    if data.conversation_id:
        conversation = await session.get(ChatConversation, data.conversation_id)
        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found")
    else:
        title = generate_title(data.message)
        conversation = ChatConversation(title=title)
        session.add(conversation)
        await session.commit()
        await session.refresh(conversation)

    # Save user message
    user_msg = ChatMessage(
        conversation_id=conversation.id,
        role="user",
        content=data.message,
    )
    session.add(user_msg)
    await session.commit()

    # Get conversation history
    history_result = await session.execute(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == conversation.id)
        .order_by(ChatMessage.created_at)
    )
    history = history_result.scalars().all()
    messages = [{"role": msg.role, "content": msg.content} for msg in history[:-1]]  # exclude last

    # Get AI response
    ai_response = ai_chat(messages, data.message)

    # Save assistant message
    assistant_msg = ChatMessage(
        conversation_id=conversation.id,
        role="assistant",
        content=ai_response,
    )
    session.add(assistant_msg)
    await session.commit()
    await session.refresh(assistant_msg)

    return ChatResponse(
        conversation_id=conversation.id,
        message=ChatMessageResponse.model_validate(assistant_msg),
    )


@router.get("/conversations", response_model=list[ChatConversationResponse])
async def list_conversations(session: AsyncSession = Depends(get_session)):
    result = await session.execute(
        select(ChatConversation).order_by(ChatConversation.updated_at.desc())
    )
    return result.scalars().all()


@router.get("/conversations/{conversation_id}", response_model=ChatConversationDetail)
async def get_conversation(
    conversation_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
):
    conversation = await session.get(ChatConversation, conversation_id)
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    messages_result = await session.execute(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == conversation_id)
        .order_by(ChatMessage.created_at)
    )
    messages = messages_result.scalars().all()

    return ChatConversationDetail(
        id=conversation.id,
        title=conversation.title,
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        messages=[ChatMessageResponse.model_validate(m) for m in messages],
    )


@router.delete("/conversations/{conversation_id}")
async def delete_conversation(
    conversation_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
):
    conversation = await session.get(ChatConversation, conversation_id)
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    # Delete messages first
    messages_result = await session.execute(
        select(ChatMessage).where(ChatMessage.conversation_id == conversation_id)
    )
    for msg in messages_result.scalars().all():
        await session.delete(msg)

    await session.delete(conversation)
    await session.commit()
    return {"status": "deleted"}
